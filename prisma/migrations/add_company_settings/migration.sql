-- إنشاء جدول إعدادات الشركة المالية والتشغيلية
CREATE TABLE IF NOT EXISTS "company_settings" (
    "id"                     VARCHAR(36)    PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "company_id"             VARCHAR(36)    NOT NULL UNIQUE,
    "currency_symbol"        VARCHAR(10)    NOT NULL DEFAULT 'ج.م',
    "currency_code"          VARCHAR(5)     NOT NULL DEFAULT 'EGP',
    "currency_position"      VARCHAR(10)    NOT NULL DEFAULT 'after',
    "default_tax_rate"       DECIMAL(5,2)   NOT NULL DEFAULT 14,
    "tax_included_in_price"  BOOLEAN        NOT NULL DEFAULT false,
    "tax_label"              VARCHAR(100)   NOT NULL DEFAULT 'ضريبة القيمة المضافة',
    "sale_prefix"            VARCHAR(20)    NOT NULL DEFAULT 'SL-',
    "purchase_prefix"        VARCHAR(20)    NOT NULL DEFAULT 'PO-',
    "return_prefix"          VARCHAR(20)    NOT NULL DEFAULT 'RET-',
    "receipt_header"         VARCHAR(255),
    "receipt_footer"         VARCHAR(255),
    "receipt_show_tax"       BOOLEAN        NOT NULL DEFAULT true,
    "receipt_show_logo"      BOOLEAN        NOT NULL DEFAULT false,
    "receipt_width"          VARCHAR(10)    NOT NULL DEFAULT '80mm',
    "allow_negative_stock"   BOOLEAN        NOT NULL DEFAULT false,
    "low_stock_alert"        BOOLEAN        NOT NULL DEFAULT true,
    "enable_loyalty_points"  BOOLEAN        NOT NULL DEFAULT false,
    "points_per_currency"    DECIMAL(5,2)   NOT NULL DEFAULT 1,
    "created_at"             TIMESTAMP(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"             TIMESTAMP(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "company_settings_company_id_fkey"
        FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE
);
