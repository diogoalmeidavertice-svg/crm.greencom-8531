CREATE TABLE `crm_incoming_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`idempotency_key` text NOT NULL,
	`source_id` text NOT NULL,
	`name` text NOT NULL,
	`details` text NOT NULL,
	`status` text DEFAULT 'Pendente' NOT NULL,
	`received_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `crm_incoming_proposals_key` ON `crm_incoming_proposals` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `crm_incoming_proposals_received` ON `crm_incoming_proposals` (`received_at`);