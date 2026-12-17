import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canContact, formatDate, formatPhone, phoneDigits } from "@/lib/format";

export function PhoneLink({ phone }: { phone: string }) {
  if (!canContact(phone)) return <span>{phone || 'No mobile number'}</span>;
  return (
    <a href={`tel:+${phoneDigits(phone)}`} className="tabular-nums text-primary hover:underline">
      {formatPhone(phone)}
    </a>
  );
}

export function CallButton({ phone, name }: { phone: string; name: string }) {
  if (!canContact(phone)) return <Button disabled size="sm" className="h-11 md:h-8" title={phone ? "Contact disabled" : "No mobile number"}><Phone /> Call</Button>;
  return (
    <Button asChild size="sm" className="h-11 md:h-8">
      <a href={`tel:+${phoneDigits(phone)}`} aria-label={`Call ${name}`}>
        <Phone /> Call
      </a>
    </Button>
  );
}

export function WhatsAppButton({ phone, name, policyType, renewalDate }: { phone: string; name: string; policyType: string; renewalDate: string }) {
  if (!canContact(phone)) return <Button disabled size="sm" variant="outline" className="h-11 md:h-8" title={phone ? "Contact disabled" : "No mobile number"}><MessageCircle /> WhatsApp</Button>;
  const first = name.split(" ")[0] ?? name;
  const text = `Hello ${first}, this is a reminder that your ${policyType} policy is due for renewal on ${formatDate(renewalDate)}. Please let us know a good time to talk.`;
  return (
    <Button asChild size="sm" variant="outline" className="h-11 md:h-8">
      <a href={`https://wa.me/${phoneDigits(phone)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${name}`}>
        <MessageCircle /> WhatsApp
      </a>
    </Button>
  );
}
