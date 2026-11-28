import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Suspense } from "react";
import { CheckTxForm } from "@/components/donate/CheckTxForm";
import { CopyButton } from "@/components/trust/CopyButton";
import { getCampaign, getReceivingAccount } from "@/lib/data";
import { config } from "@/lib/config";

export const metadata = { title: "Pay from any wallet" };

export default function PayPage(props: PageProps<"/c/[slug]/pay">) {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-10 lg:px-10">
      <Suspense fallback={<div className="skeleton h-[560px] rounded-[32px]" />}>
        <PayContent {...props} />
      </Suspense>
    </div>
  );
}

function Field({ label, children, strong = false, copy }: { label: string; children: React.ReactNode; strong?: boolean; copy?: { value: string; label: string } }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl px-4 py-3.5 ${strong ? "border-2 border-ink bg-paper" : "border border-line bg-white"}`}>
      <span className="basis-full text-xs font-bold uppercase tracking-[0.08em] text-muted sm:w-24 sm:flex-none sm:basis-auto">{label}</span>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</span>
      {copy && <CopyButton value={copy.value} label={copy.label} display="Copy" tone={strong ? "dark" : "light"} />}
    </div>
  );
}

async function PayContent({ params }: PageProps<"/c/[slug]/pay">) {
  const { slug } = await params;
  const campaign = await getCampaign(slug);
  if (!campaign) notFound();
  const account = await getReceivingAccount(campaign.receivingAccountId);
  if (!account) notFound();
  const sep7 = `web+stellar:pay?destination=${account.publicKey}&asset_code=USDC&asset_issuer=${config.usdc.issuer}&memo=${campaign.refCode}&memo_type=MEMO_TEXT`;
  const open = campaign.status === "active";
  const qrSvg = await QRCode.toString(sep7, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0B0D17", light: "#FFFFFF" } });

  return (
    <>
      <Link href={`/c/${campaign.slug}`} className="text-sm text-muted hover:text-ink">← {campaign.title}</Link>
      <h1 className="display mt-4 text-5xl">Pay from any Stellar wallet</h1>
      <p className="mt-3 max-w-2xl text-[17px] text-muted">
        Lobstr, xBull, Albedo or any Stellar wallet works. Send USDC with the memo below and your gift shows up on the campaign page within seconds.
      </p>

      {!open && (
        <p className="mt-6 rounded-2xl bg-pending-bg p-4 text-sm font-semibold text-pending">
          This campaign isn&apos;t taking new gifts right now. Payments that still arrive are recorded and shown publicly.
        </p>
      )}

      <div className="mt-8 flex flex-wrap gap-7">
        <div className="flex min-w-0 flex-[1.4_1_480px] flex-col gap-2.5">
          <Field label="Network"><strong>Stellar</strong></Field>
          <Field label="Send to" copy={{ value: account.publicKey, label: "receiving address" }}>
            <span className="nums text-sm">{account.publicKey}</span>
          </Field>
          <Field label="Asset" copy={{ value: config.usdc.issuer, label: "USDC issuer" }}>
            <strong>USDC</strong> <span className="text-sm text-muted">issued by Circle</span>
          </Field>
          <Field label="Memo" strong copy={{ value: campaign.refCode, label: "memo" }}>
            <span className="nums text-2xl font-bold">{campaign.refCode}</span>
            <br />
            <span className="text-[13px] font-semibold text-pending">Required, as text. Without it your gift may need to be matched by hand.</span>
          </Field>
          <div className="mt-2 rounded-[18px] bg-[#EEF2FF] p-5 text-sm leading-relaxed">
            <strong>First time giving on Stellar?</strong>
            <ol className="mt-1.5 list-decimal pl-5">
              <li>Get a Stellar wallet like Freighter or Lobstr.</li>
              <li>Turn on USDC in your wallet. It takes one tap.</li>
              <li>Add USDC, then send it with the memo above.</li>
            </ol>
          </div>
          <p className="text-[12.5px] text-muted">Never put your name, email or phone number in the memo. Only the code above.</p>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <div className="rounded-[22px] border border-line bg-white p-6 text-center">
            <div
              role="img"
              aria-label="QR code with the payment details pre-filled"
              className="mx-auto size-52 [&_svg]:h-full [&_svg]:w-full"
              // Generated locally from our own payment URI (no user HTML)
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <p className="mt-4 text-sm text-body">Scan with a Stellar wallet: address, asset and memo filled in.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <CopyButton value={sep7} label="payment link" display="Copy pay link" />
            </div>
          </div>
          <CheckTxForm />
        </div>
      </div>
    </>
  );
}
