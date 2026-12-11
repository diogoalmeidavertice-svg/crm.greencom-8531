CREATE TABLE `crm_website_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`idempotency_key` text NOT NULL,
	`fingerprint` text NOT NULL,
	`name` text NOT NULL,
	`customer_type` text NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`service` text NOT NULL,
	`message` text NOT NULL,
	`consent_at` text NOT NULL,
	`received_at` text NOT NULL,
	`rate_bucket` text,
	`attachments` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `crm_website_requests_key` ON `crm_website_requests` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `crm_website_requests_received` ON `crm_website_requests` (`received_at`,`id`);--> statement-breakpoint
CREATE INDEX `crm_website_requests_rate` ON `crm_website_requests` (`rate_bucket`);