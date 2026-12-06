import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const verifySchema = z.object({
  appointmentId: z.string().uuid(),
  amount: z.number().nonnegative(),
  razorpay_order_id: z.string().min(3),
  razorpay_payment_id: z.string().min(3),
  razorpay_signature: z.string().min(3),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid payment verification payload' },
        { status: 400 }
      );
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return NextResponse.json(
        { error: 'Razorpay secret not configured on server' },
        { status: 500 }
      );
    }

    const {
      appointmentId,
      amount,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = parsed.data;

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return NextResponse.json(
        { error: 'Payment signature verification failed' },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Supabase server credentials missing' },
        { status: 500 }
      );
    }

    const adminDb = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error: payErr } = await adminDb.from('payments').insert({
      appointment_id: appointmentId,
      amount,
      payment_method: 'razorpay',
      status: 'paid',
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      paid_at: new Date().toISOString(),
    });

    if (payErr) {
      return NextResponse.json({ error: payErr.message }, { status: 500 });
    }

    const { error: apptErr } = await adminDb
      .from('appointments')
      .update({
        payment_status: 'paid',
        updated_at: new Date().toISOString(),
      })
      .eq('id', appointmentId);

    if (apptErr) {
      return NextResponse.json({ error: apptErr.message }, { status: 500 });
    }

    return NextResponse.json({ verified: true, appointmentId });
  } catch {
    return NextResponse.json(
      { error: 'Unexpected server error during payment verification' },
      { status: 500 }
    );
  }
}

