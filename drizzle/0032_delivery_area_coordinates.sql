ALTER TABLE "delivery_areas" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "delivery_areas" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "delivery_areas" ADD COLUMN "radius_meters" integer DEFAULT 1000 NOT NULL;--> statement-breakpoint
ALTER TABLE "delivery_areas" ADD COLUMN "boundary_code" varchar(64);--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0949754, "lng" = 31.3035054, "radius_meters" = 1200, "boundary_code" = 'nabroh_city' WHERE "name" = 'مدينة نبروه' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0829115, "lng" = 31.3033742, "radius_meters" = 1000 WHERE "name" = 'كفر الجنينة البحري' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0954453, "lng" = 31.2674074, "radius_meters" = 1000 WHERE "name" = 'درين' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0998836, "lng" = 31.3188398, "radius_meters" = 1000 WHERE "name" = 'العزبة الحمراء' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.1337509, "lng" = 31.3140479, "radius_meters" = 1000 WHERE "name" = 'الطيبة' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.1268683, "lng" = 31.3309485, "radius_meters" = 1000 WHERE "name" = 'الدروتين' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.1067534, "lng" = 31.2881498, "radius_meters" = 1000 WHERE "name" = 'نشا' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0747868, "lng" = 31.2831089, "radius_meters" = 1000 WHERE "name" = 'كفر الحصة' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.1363343, "lng" = 31.3281397, "radius_meters" = 1000 WHERE "name" = 'كفر بهوت' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.1395445, "lng" = 31.3128231, "radius_meters" = 1000 WHERE "name" = 'طبنوها' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0726149, "lng" = 31.333553, "radius_meters" = 1000 WHERE "name" = 'سرسق' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0912354, "lng" = 31.2396074, "radius_meters" = 1000 WHERE "name" = 'تيرة' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.1238507, "lng" = 31.2384424, "radius_meters" = 1000 WHERE "name" = 'كفر الأبحر' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0587502, "lng" = 31.2717741, "radius_meters" = 1000 WHERE "name" = 'طنيخ' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0752233, "lng" = 31.2391091, "radius_meters" = 1000 WHERE "name" = 'أبستو' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.1705834, "lng" = 31.3304838, "radius_meters" = 1000 WHERE "name" = 'بهوت' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.06694, "lng" = 31.24917, "radius_meters" = 1000 WHERE "name" = 'ميت عباد' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0603531, "lng" = 31.2401835, "radius_meters" = 1000 WHERE "name" = 'بانوب' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.062346, "lng" = 31.2509227, "radius_meters" = 1000 WHERE "name" = 'كفر الدكروري' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.0592969, "lng" = 31.248935, "radius_meters" = 1000 WHERE "name" = 'أفنيش' AND "lat" IS NULL;--> statement-breakpoint
UPDATE "delivery_areas" SET "lat" = 31.1999287, "lng" = 31.3472504, "radius_meters" = 1000 WHERE "name" = 'الخازندار' AND "lat" IS NULL;