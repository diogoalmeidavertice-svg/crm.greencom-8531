ALTER TABLE `crm_incoming_proposals` ADD `customer_id` text REFERENCES crm_customers(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `crm_incoming_proposals` ADD `deletion_started_at` text;--> statement-breakpoint
ALTER TABLE `crm_incoming_proposals` ADD `deleted_at` text;