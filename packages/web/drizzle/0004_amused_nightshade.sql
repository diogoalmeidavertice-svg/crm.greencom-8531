ALTER TABLE `crm_website_requests` ADD `status` text DEFAULT 'Pendente' NOT NULL;--> statement-breakpoint
ALTER TABLE `crm_website_requests` ADD `customer_id` text REFERENCES `crm_customers`(`id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `crm_website_requests` ADD `deletion_started_at` text;--> statement-breakpoint
ALTER TABLE `crm_website_requests` ADD `deleted_at` text;--> statement-breakpoint
CREATE UNIQUE INDEX `crm_website_requests_customer` ON `crm_website_requests` (`customer_id`);