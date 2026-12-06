import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const reminderSchema = z.object({
  appointmentId: z.string().uuid(),
  customerPhone: z.string().min(10),
  customerEmail: z.string().email().optional().nullable(),
  reminderType: z.enum([
    'confirmation',
    '24h_before',
    '2h_before',
    'cancelled',
    'feedback',
    'repeat_visit',
  ]),
  channel: z.enum(['whatsapp', 'sms', 'email']).default('whatsapp'),
  message: z.string().min(1).max(1000),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = reminderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid reminder request data' },
        { status: 400 }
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

    const { appointmentId, customerPhone, customerEmail, reminderType, channel, message } =
      parsed.data;

    let status: 'scheduled' | 'sent' | 'failed' = 'scheduled';
    let providerResponse = 'Queued in reminders table (configure provider API key to send live)';

    if (channel === 'whatsapp' && process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
      const waRes = await fetch(
        `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_API_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: customerPhone.replace(/\D/g, ''),
            type: 'text',
            text: { body: message },
          }),
        }
      );

      if (waRes.ok) {
        status = 'sent';
        providerResponse = 'WhatsApp Business API delivered';
      } else {
        status = 'failed';
        providerResponse = `WhatsApp API error (${waRes.status})`;
      }
    }

    const { data, error } = await adminDb
      .from('reminders')
      .insert({
        appointment_id: appointmentId,
        customer_phone: customerPhone.replace(/\D/g, ''),
        customer_email: customerEmail || null,
        reminder_type: reminderType,
        channel,
        scheduled_for: new Date().toISOString(),
        sent_at: status === 'sent' ? new Date().toISOString() : null,
        status,
        provider_response: providerResponse,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ reminder: data });
  } catch {
    return NextResponse.json(
      { error: 'Failed to process reminder request' },
      { status: 500 }
    );
  }
}

