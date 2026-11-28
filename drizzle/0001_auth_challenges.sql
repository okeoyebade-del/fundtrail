CREATE TABLE "auth_challenges" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"purpose" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"consumed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"pending_name" text,
	"pending_org_name" text,
	"pending_password_hash" text
);
--> statement-breakpoint
CREATE INDEX "auth_challenges_email_created_idx" ON "auth_challenges" USING btree ("email","created_at");--> statement-breakpoint
CREATE INDEX "auth_challenges_expires_idx" ON "auth_challenges" USING btree ("expires_at");