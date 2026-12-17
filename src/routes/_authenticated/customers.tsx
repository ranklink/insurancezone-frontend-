// @refresh reset
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Pencil, Plus, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/app/Layout";
import { customersQuery, useSaveCustomer } from "@/features/customers/api";
import {
  canContact,
  formatDate,
  formatINR,
  formatPhone,
  phoneDigits,
  whatsappNumber,
  isValidIndianMobile,
} from "@/lib/format";
import type { Customer, CustomerInput } from "@/lib/temporary-workspace";

export const Route = createFileRoute("/_authenticated/customers")({
  loader: ({ context }) => context.queryClient.ensureQueryData(customersQuery),
  component: Customers,
  head: () => ({
    meta: [
      { title: "Customers · RenewDesk" },
      {
        name: "description",
        content: "Customer contacts and vehicle details in your RenewDesk workspace.",
      },
      { property: "og:title", content: "Customers · RenewDesk" },
      {
        property: "og:description",
        content: "Customer contacts and vehicle details in your RenewDesk workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const blank: CustomerInput = {
  full_name: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
  whatsapp: "",
  vehicle_type: "",
  vehicle_registration: "",
  vehicle_make: "",
  vehicle_model: "",
  expiry_date: "",
  ncb_percent: "",
  od_premium: "",
  tp_premium: "",
  total_premium: "",
  add_on_covers: "",
};

function Customers() {
  const { data } = useSuspenseQuery(customersQuery);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Customer | "new" | null>(null);
  const [form, setForm] = useState<CustomerInput>(blank);
  const save = useSaveCustomer();
  const begin = (customer: Customer | "new") => {
    save.reset();
    setEditing(customer);
    setForm(customer === "new" ? { ...blank } : { ...blank, ...customer });
  };
  const filtered = data.filter((customer) =>
    [
      customer.full_name,
      customer.phone,
      customer.whatsapp,
      customer.email,
      customer.vehicle_type,
      customer.vehicle_registration,
      customer.vehicle_make,
      customer.vehicle_model,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  );
  const update = (key: keyof CustomerInput, value: string) =>
    setForm((old) => ({ ...old, [key]: value }));

  if (editing)
    return (
      <>
        <PageHeader title={editing === "new" ? "Add customer" : "Edit customer"} />
        <form
          className="max-w-4xl space-y-6"
          onSubmit={async (event) => {
            event.preventDefault();
            if (form.whatsapp && !isValidIndianMobile(form.whatsapp)) return;
            try {
              await save.mutateAsync({
                input: form,
                ...(editing === "new" ? {} : { id: editing.id }),
              });
              setEditing(null);
            } catch {
              /* Mutation displays the error. */
            }
          }}
        >
          <section className="space-y-4">
            <h2 className="border-b pb-2 text-base font-semibold">Contact details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Customer name" id="full-name">
                <Input
                  id="full-name"
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={form.full_name}
                  onChange={(event) => update("full_name", event.target.value)}
                />
              </Field>
              <Field label="Contact number" id="phone">
                <Input
                  id="phone"
                  required
                  type="tel"
                  autoComplete="tel"
                  maxLength={16}
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                />
              </Field>
              <Field label="Email" id="customer-email">
                <Input
                  id="customer-email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  value={form.email}
                  onChange={(event) => update("email", event.target.value)}
                />
              </Field>
              <Field label="WhatsApp number (optional)" id="whatsapp">
                <Input
                  id="whatsapp"
                  type="tel"
                  autoComplete="off"
                  maxLength={24}
                  value={form.whatsapp ?? ""}
                  onChange={(event) => update("whatsapp", event.target.value)}
                  aria-invalid={!!form.whatsapp && !isValidIndianMobile(form.whatsapp)}
                />
                <span className="text-xs text-muted-foreground">
                  {form.whatsapp && !isValidIndianMobile(form.whatsapp)
                    ? "Enter a valid Indian mobile number."
                    : "Leave blank to use the contact number."}
                </span>
              </Field>
            </div>
          </section>
          <section className="space-y-4">
            <h2 className="border-b pb-2 text-base font-semibold">Vehicle and renewal</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Vehicle type" id="vehicle-type">
                <Input
                  id="vehicle-type"
                  maxLength={100}
                  value={form.vehicle_type}
                  onChange={(event) => update("vehicle_type", event.target.value)}
                />
              </Field>
              <Field label="Vehicle registration number" id="vehicle-registration">
                <Input
                  id="vehicle-registration"
                  maxLength={30}
                  value={form.vehicle_registration}
                  onChange={(event) =>
                    update("vehicle_registration", event.target.value.toUpperCase())
                  }
                />
              </Field>
              <Field label="Make" id="vehicle-make">
                <Input
                  id="vehicle-make"
                  maxLength={100}
                  value={form.vehicle_make}
                  onChange={(event) => update("vehicle_make", event.target.value)}
                />
              </Field>
              <Field label="Model" id="vehicle-model">
                <Input
                  id="vehicle-model"
                  maxLength={100}
                  value={form.vehicle_model}
                  onChange={(event) => update("vehicle_model", event.target.value)}
                />
              </Field>
              <Field label="Expiry date" id="expiry-date">
                <Input
                  id="expiry-date"
                  type="date"
                  value={form.expiry_date}
                  onChange={(event) => update("expiry_date", event.target.value)}
                />
              </Field>
              <Field label="NCB (%)" id="ncb-percent">
                <Input
                  id="ncb-percent"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  inputMode="decimal"
                  value={form.ncb_percent}
                  onChange={(event) => update("ncb_percent", event.target.value)}
                />
              </Field>
            </div>
          </section>
          <section className="space-y-4">
            <h2 className="border-b pb-2 text-base font-semibold">Premium and add-on covers</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <MoneyField
                label="OD premium"
                id="od-premium"
                value={form.od_premium ?? ""}
                update={(value) => update("od_premium", value)}
              />
              <MoneyField
                label="T/P premium"
                id="tp-premium"
                value={form.tp_premium ?? ""}
                update={(value) => update("tp_premium", value)}
              />
              <MoneyField
                label="Total premium"
                id="total-premium"
                value={form.total_premium ?? ""}
                update={(value) => update("total_premium", value)}
              />
            </div>
            <Field label="Add-on covers" id="add-on-covers">
              <Textarea
                id="add-on-covers"
                maxLength={1000}
                placeholder="List included add-on covers"
                value={form.add_on_covers}
                onChange={(event) => update("add_on_covers", event.target.value)}
              />
            </Field>
          </section>
          <section className="grid gap-4 sm:grid-cols-2">
            <Field label="Address (optional)" id="address">
              <Textarea
                id="address"
                autoComplete="street-address"
                maxLength={500}
                value={form.address}
                onChange={(event) => update("address", event.target.value)}
              />
            </Field>
            <Field label="Notes (optional)" id="notes">
              <Textarea
                id="notes"
                maxLength={2000}
                value={form.notes}
                onChange={(event) => update("notes", event.target.value)}
              />
            </Field>
          </section>
          {save.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {save.error.message}
            </p>
          ) : null}
          <div className="flex gap-3 border-t pt-5">
            <Button type="submit" disabled={save.isPending} className="h-11">
              {save.isPending ? "Saving…" : "Save customer"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={save.isPending}
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      </>
    );

  return (
    <>
      <PageHeader
        title="Customers"
        description={`${data.length} ${data.length === 1 ? "customer" : "customers"}`}
        action={
          <Button className="h-11" onClick={() => begin("new")}>
            <Plus />
            Add customer
          </Button>
        }
      />
      <div className="relative mb-5 max-w-lg">
        <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" />
        <Input
          aria-label="Search customers"
          placeholder="Search customer, contact, vehicle or registration"
          className="h-11 pl-10"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {filtered.length === 0 ? (
        <div className="border-y py-16 text-center">
          <Users className="mx-auto mb-3 size-8 text-muted-foreground" />
          <h2 className="font-medium">{search ? "No matching customers" : "No customers yet"}</h2>
          {!search ? (
            <Button variant="outline" className="mt-4 h-11" onClick={() => begin("new")}>
              <Plus />
              Add your first customer
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[1500px] text-left text-sm">
              <caption className="sr-only">
                Customer contact, vehicle, expiry and premium details
              </caption>
              <thead className="border-b bg-muted text-muted-foreground">
                <tr>
                  {[
                    "Customer name",
                    "Contact number",
                    "Email",
                    "Vehicle type",
                    "Vehicle reg. no.",
                    "Make",
                    "Model",
                    "Expiring date",
                    "NCB",
                    "OD premium",
                    "T/P premium",
                    "Total premium",
                    "Add-on covers",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} scope="col" className="whitespace-nowrap p-3 font-medium">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((customer) => (
                  <tr key={customer.id} className="border-b last:border-0">
                    <td className="p-3 font-medium">{customer.full_name}</td>
                    <td className="whitespace-nowrap p-3 tabular-nums">
                      {formatPhone(customer.phone)}
                    </td>
                    <td className="max-w-56 break-all p-3">{customer.email || "—"}</td>
                    <td className="p-3">{customer.vehicle_type || "—"}</td>
                    <td className="whitespace-nowrap p-3">
                      {customer.vehicle_registration || "—"}
                    </td>
                    <td className="p-3">{customer.vehicle_make || "—"}</td>
                    <td className="p-3">{customer.vehicle_model || "—"}</td>
                    <td className="whitespace-nowrap p-3 tabular-nums">
                      {formatDate(customer.expiry_date)}
                    </td>
                    <td className="whitespace-nowrap p-3 tabular-nums">
                      {customer.ncb_percent ? `${customer.ncb_percent}%` : "—"}
                    </td>
                    <td className="whitespace-nowrap p-3 tabular-nums">
                      {money(customer.od_premium)}
                    </td>
                    <td className="whitespace-nowrap p-3 tabular-nums">
                      {money(customer.tp_premium)}
                    </td>
                    <td className="whitespace-nowrap p-3 tabular-nums">
                      {money(customer.total_premium)}
                    </td>
                    <td className="max-w-64 whitespace-normal p-3">
                      {customer.add_on_covers || "—"}
                    </td>
                    <td className="p-3">
                      <CustomerActions customer={customer} edit={() => begin(customer)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 space-y-3 md:hidden">
            {filtered.map((customer) => (
              <article key={customer.id} className="rounded-xl border bg-card p-4">
                <h2 className="break-words font-semibold">{customer.full_name}</h2>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <Detail label="Contact" value={formatPhone(customer.phone)} />
                  <Detail label="Email" value={customer.email} />
                  <Detail
                    label="Vehicle"
                    value={[customer.vehicle_type, customer.vehicle_make, customer.vehicle_model]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                  <Detail label="Registration" value={customer.vehicle_registration} />
                  <Detail label="Expiring" value={formatDate(customer.expiry_date)} />
                  <Detail
                    label="NCB"
                    value={customer.ncb_percent ? `${customer.ncb_percent}%` : ""}
                  />
                  <Detail label="OD premium" value={money(customer.od_premium)} />
                  <Detail label="T/P premium" value={money(customer.tp_premium)} />
                  <Detail label="Total premium" value={money(customer.total_premium)} />
                  <Detail label="Add-on covers" value={customer.add_on_covers} />
                </dl>
                <div className="mt-4">
                  <CustomerActions customer={customer} edit={() => begin(customer)} />
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
function MoneyField({
  label,
  id,
  value,
  update,
}: {
  label: string;
  id: string;
  value: string;
  update: (value: string) => void;
}) {
  return (
    <Field label={`${label} (₹)`} id={id}>
      <Input
        id={id}
        type="number"
        min="0"
        max="999999999999"
        step="0.01"
        inputMode="decimal"
        value={value}
        onChange={(event) => update(event.target.value)}
      />
    </Field>
  );
}
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words">{value || "—"}</dd>
    </div>
  );
}
function money(value: string) {
  return value && Number.isFinite(Number(value)) ? formatINR(Number(value)) : "—";
}
function CustomerActions({ customer, edit }: { customer: Customer; edit: () => void }) {
  const whatsapp = whatsappNumber(customer);
  return (
    <div className="flex flex-wrap gap-2">
      {canContact(customer.phone) && (
        <Button asChild variant="outline" size="sm" className="min-h-11">
          <a href={`tel:+${phoneDigits(customer.phone)}`}>Call</a>
        </Button>
      )}
      {canContact(whatsapp) && (
        <Button asChild variant="outline" size="sm" className="min-h-11">
          <a
            href={`https://wa.me/${phoneDigits(whatsapp)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label={`Edit ${customer.full_name}`}
        title="Edit customer"
        onClick={edit}
      >
        <Pencil className="size-4" />
      </Button>
    </div>
  );
}
