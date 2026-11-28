CREATE TABLE "campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"receiving_account_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"ref_code" text NOT NULL,
	"title" text NOT NULL,
	"purpose" text NOT NULL,
	"story" text DEFAULT '' NOT NULL,
	"category" text DEFAULT 'Community' NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"cover" text DEFAULT '/images/wall-w5.jpg' NOT NULL,
	"target_units" bigint NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaigns_slug_unique" UNIQUE("slug"),
	CONSTRAINT "campaigns_ref_code_unique" UNIQUE("ref_code")
);
--> statement-breakpoint
CREATE TABLE "contributions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"receiving_account_id" uuid NOT NULL,
	"campaign_id" uuid,
	"operation_id" text NOT NULL,
	"tx_hash" text NOT NULL,
	"source_account" text NOT NULL,
	"amount_units" bigint,
	"asset_code" text,
	"asset_issuer" text,
	"memo" text,
	"status" text NOT NULL,
	"status_reason" text,
	"attribution" text,
	"ledger" integer,
	"closed_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contributions_operation_id_unique" UNIQUE("operation_id")
);
--> statement-breakpoint
CREATE TABLE "disbursements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"amount_units" bigint NOT NULL,
	"purpose" text NOT NULL,
	"recipient_reference" text NOT NULL,
	"disbursed_on" timestamp with time zone NOT NULL,
	"evidence_type" text NOT NULL,
	"tx_hash" text,
	"verification" text NOT NULL,
	"verification_reason" text,
	"onchain_amount_units" bigint,
	"recipient_account" text,
	"ledger" integer,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outflows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"receiving_account_id" uuid NOT NULL,
	"operation_id" text NOT NULL,
	"tx_hash" text NOT NULL,
	"to_account" text NOT NULL,
	"amount_units" bigint NOT NULL,
	"closed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "outflows_operation_id_unique" UNIQUE("operation_id")
);
--> statement-breakpoint
CREATE TABLE "receiving_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"label" text NOT NULL,
	"public_key" text NOT NULL,
	"ownership_verified_at" timestamp with time zone,
	"trustline_ok" boolean DEFAULT false NOT NULL,
	"usdc_balance_units" bigint DEFAULT 0 NOT NULL,
	"cursor" text DEFAULT '0' NOT NULL,
	"last_synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "receiving_accounts_public_key_unique" UNIQUE("public_key")
);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "slug" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "about" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "location" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_receiving_account_id_receiving_accounts_id_fk" FOREIGN KEY ("receiving_account_id") REFERENCES "public"."receiving_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_receiving_account_id_receiving_accounts_id_fk" FOREIGN KEY ("receiving_account_id") REFERENCES "public"."receiving_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disbursements" ADD CONSTRAINT "disbursements_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outflows" ADD CONSTRAINT "outflows_receiving_account_id_receiving_accounts_id_fk" FOREIGN KEY ("receiving_account_id") REFERENCES "public"."receiving_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receiving_accounts" ADD CONSTRAINT "receiving_accounts_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campaigns_org_idx" ON "campaigns" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "contributions_campaign_idx" ON "contributions" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "contributions_tx_idx" ON "contributions" USING btree ("tx_hash");--> statement-breakpoint
CREATE INDEX "contributions_account_idx" ON "contributions" USING btree ("receiving_account_id");--> statement-breakpoint
CREATE INDEX "disbursements_campaign_idx" ON "disbursements" USING btree ("campaign_id");--> statement-breakpoint
CREATE UNIQUE INDEX "disbursements_tx_unique" ON "disbursements" USING btree ("tx_hash");--> statement-breakpoint
CREATE INDEX "outflows_tx_idx" ON "outflows" USING btree ("tx_hash");--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_slug_unique" UNIQUE("slug");