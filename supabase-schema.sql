-- =====================================================
-- CUSTOM MICRO-ERP SYSTEM FOR SILKSCREEN PRINTING
-- Supabase SQL Migration Script
-- =====================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- ENUMS
-- =====================================================

CREATE TYPE order_status AS ENUM ('Pending', 'Confirmed', 'Production', 'Ready');
CREATE TYPE action_stage AS ENUM ('Framed', 'Printed', 'Count_Repack');
CREATE TYPE procurement_status AS ENUM ('Ordered', 'Received');
CREATE TYPE claim_type AS ENUM ('Advance', 'Leave', 'Fine', 'Bonus');

-- =====================================================
-- CORE ENTITIES
-- =====================================================

-- Table: customers
CREATE TABLE customers (
    customer_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    contact_info TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: designs (with self-referencing for versioning)
CREATE TABLE designs (
    design_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parent_design_id UUID REFERENCES designs(design_id) ON DELETE SET NULL,
    design_name TEXT NOT NULL,
    version INTEGER DEFAULT 1,
    photo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index on design_name for fast searching
CREATE INDEX idx_designs_name ON designs(design_name);

-- Table: orders
CREATE TABLE orders (
    order_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
    status order_status DEFAULT 'Pending',
    deliver_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: order_line_items
CREATE TABLE order_line_items (
    line_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
    design_id UUID NOT NULL REFERENCES designs(design_id) ON DELETE RESTRICT,
    qty INTEGER NOT NULL CHECK (qty > 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- PRODUCTION & INVENTORY
-- =====================================================

-- Table: print_log
CREATE TABLE print_log (
    log_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
    action_stage action_stage NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    notes TEXT
);

-- Table: ink_inventory
CREATE TABLE ink_inventory (
    ink_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    color_name TEXT NOT NULL UNIQUE,
    manual_stock_level DECIMAL(10, 2) DEFAULT 0,
    alert_limit DECIMAL(10, 2) DEFAULT 0,
    last_checked TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: jit_procurement (Just-in-Time procurement)
CREATE TABLE jit_procurement (
    po_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
    supplier_name TEXT NOT NULL,
    total_cost DECIMAL(12, 2) NOT NULL CHECK (total_cost >= 0),
    status procurement_status DEFAULT 'Ordered',
    ordered_date TIMESTAMPTZ DEFAULT NOW(),
    received_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- FINANCE & HR
-- =====================================================

-- Table: finance_invoices
CREATE TABLE finance_invoices (
    invoice_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
    billing_date DATE NOT NULL,
    billing_period TEXT,
    manual_price DECIMAL(12, 2) NOT NULL CHECK (manual_price >= 0),
    payment_status BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: employee_master
CREATE TABLE employee_master (
    employee_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    base_salary DECIMAL(12, 2) NOT NULL CHECK (base_salary >= 0),
    carried_credit DECIMAL(12, 2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: hr_claims_ledger
CREATE TABLE hr_claims_ledger (
    claim_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID NOT NULL REFERENCES employee_master(employee_id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    claim_type claim_type NOT NULL,
    amount DECIMAL(12, 2) NOT NULL CHECK (amount >= 0),
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- TRIGGERS FOR UPDATED_AT TIMESTAMPS
-- =====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers to all tables with updated_at
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_designs_updated_at BEFORE UPDATE ON designs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_order_line_items_updated_at BEFORE UPDATE ON order_line_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_ink_inventory_updated_at BEFORE UPDATE ON ink_inventory FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_jit_procurement_updated_at BEFORE UPDATE ON jit_procurement FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_finance_invoices_updated_at BEFORE UPDATE ON finance_invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_employee_master_updated_at BEFORE UPDATE ON employee_master FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_hr_claims_ledger_updated_at BEFORE UPDATE ON hr_claims_ledger FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- HELPER VIEWS
-- =====================================================

-- View: Low ink stock alerts
CREATE VIEW low_ink_stock AS
SELECT
    ink_id,
    color_name,
    manual_stock_level,
    alert_limit,
    last_checked
FROM ink_inventory
WHERE manual_stock_level < alert_limit;

-- View: Active orders summary
CREATE VIEW active_orders_summary AS
SELECT
    o.order_id,
    o.status,
    c.name AS customer_name,
    o.deliver_date,
    COUNT(oli.line_id) AS line_items_count,
    o.created_at
FROM orders o
JOIN customers c ON o.customer_id = c.customer_id
LEFT JOIN order_line_items oli ON o.order_id = oli.order_id
WHERE o.status IN ('Confirmed', 'Production')
GROUP BY o.order_id, o.status, c.name, o.deliver_date, o.created_at;

-- =====================================================
-- ROW LEVEL SECURITY (Optional - Enable as needed)
-- =====================================================

-- Enable RLS on all tables (uncomment to activate)
-- ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE designs ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE order_line_items ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE print_log ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE ink_inventory ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE jit_procurement ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE finance_invoices ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE employee_master ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE hr_claims_ledger ENABLE ROW LEVEL SECURITY;

-- Example RLS Policy (allow authenticated users full access)
-- CREATE POLICY "Allow authenticated users" ON customers FOR ALL USING (auth.role() = 'authenticated');

-- =====================================================
-- SAMPLE DATA (Optional - for testing)
-- =====================================================

-- Insert sample customers
INSERT INTO customers (name, contact_info) VALUES
('ABC Corporation', 'contact@abc.com, +1234567890'),
('XYZ Industries', 'info@xyz.com, +0987654321');

-- Insert sample ink colors
INSERT INTO ink_inventory (color_name, manual_stock_level, alert_limit) VALUES
('Red', 50.0, 20.0),
('Blue', 15.0, 20.0),
('Yellow', 30.0, 15.0),
('Black', 100.0, 25.0);

-- Insert sample employees
INSERT INTO employee_master (name, base_salary, carried_credit) VALUES
('John Doe', 3000.00, 0.00),
('Jane Smith', 3500.00, 0.00);

-- =====================================================
-- END OF SCHEMA
-- =====================================================
