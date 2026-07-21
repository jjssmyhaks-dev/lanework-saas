-- Lanework SaaS - Complete Database Schema
-- PostgreSQL on Neon (serverless)

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- TENANTS & USERS
-- ============================================================================

CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(64) UNIQUE NOT NULL,
    company_name VARCHAR(255),
    plan VARCHAR(32) DEFAULT 'starter',
    status VARCHAR(32) DEFAULT 'active',
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    role VARCHAR(64) DEFAULT 'user',
    avatar_url TEXT,
    phone VARCHAR(32),
    status VARCHAR(32) DEFAULT 'active',
    last_login TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(tenant_id, email)
);

CREATE INDEX idx_users_tenant ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);

-- ============================================================================
-- AGENT TASKS (core audit trail)
-- ============================================================================

CREATE TABLE agent_tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    agent_type VARCHAR(64) NOT NULL,
    action_type VARCHAR(255) NOT NULL,
    status VARCHAR(32) DEFAULT 'pending_approval',
    trust_level VARCHAR(32) DEFAULT 'propose_only',
    reasoning_trace TEXT,
    input_data JSONB DEFAULT '{}',
    output_data JSONB,
    approval_request_id UUID,
    related_entity_id VARCHAR(64),
    related_entity_type VARCHAR(64),
    error_message TEXT,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_agent_tasks_tenant ON agent_tasks(tenant_id);
CREATE INDEX idx_agent_tasks_status ON agent_tasks(tenant_id, status);
CREATE INDEX idx_agent_tasks_agent ON agent_tasks(tenant_id, agent_type);

-- ============================================================================
-- APPROVAL REQUESTS
-- ============================================================================

CREATE TABLE approval_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    agent_task_id UUID REFERENCES agent_tasks(id) ON DELETE CASCADE,
    agent_type VARCHAR(64) NOT NULL,
    action_description TEXT NOT NULL,
    status VARCHAR(32) DEFAULT 'pending',
    requested_by VARCHAR(64) NOT NULL,
    approved_by UUID REFERENCES users(id),
    rejected_by UUID REFERENCES users(id),
    rejection_reason TEXT,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================================
-- SHIPMENTS
-- ============================================================================

CREATE TABLE shipments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    tracking_number VARCHAR(128),
    order_number VARCHAR(128),
    carrier VARCHAR(128),
    carrier_service VARCHAR(128),
    status VARCHAR(32) DEFAULT 'pending',
    origin JSONB,
    destination JSONB,
    customer_name VARCHAR(255),
    customer_phone VARCHAR(32),
    customer_email VARCHAR(255),
    estimated_delivery TIMESTAMP WITH TIME ZONE,
    actual_delivery TIMESTAMP WITH TIME ZONE,
    current_location JSONB,
    eta_drift_minutes FLOAT DEFAULT 0,
    weight_kg FLOAT,
    package_count INTEGER DEFAULT 1,
    declared_value NUMERIC(10,2),
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_shipments_tenant ON shipments(tenant_id);
CREATE INDEX idx_shipments_status ON shipments(tenant_id, status);
CREATE INDEX idx_shipments_tracking ON shipments(tenant_id, tracking_number);
CREATE INDEX idx_shipments_carrier ON shipments(carrier);

CREATE TABLE shipment_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shipment_id UUID REFERENCES shipments(id) ON DELETE CASCADE,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    event_type VARCHAR(128) NOT NULL,
    description TEXT,
    location JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_shipment_events ON shipment_events(shipment_id, timestamp);

-- ============================================================================
-- WAREHOUSES
-- ============================================================================

CREATE TABLE warehouses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(64),
    address JSONB,
    status VARCHAR(32) DEFAULT 'active',
    config JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(tenant_id, name)
);

CREATE INDEX idx_warehouses_tenant ON warehouses(tenant_id);

-- ============================================================================
-- INVENTORY
-- ============================================================================

CREATE TABLE inventory_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    warehouse_id UUID REFERENCES warehouses(id) ON DELETE SET NULL,
    sku VARCHAR(128) NOT NULL,
    name VARCHAR(255),
    description TEXT,
    category VARCHAR(128),
    location VARCHAR(255),
    quantity_on_hand INTEGER DEFAULT 0,
    quantity_reserved INTEGER DEFAULT 0,
    quantity_available INTEGER DEFAULT 0,
    reorder_point INTEGER DEFAULT 0,
    reorder_quantity INTEGER DEFAULT 0,
    unit_cost NUMERIC(10,2) DEFAULT 0,
    unit_of_measure VARCHAR(32) DEFAULT 'pcs',
    low_stock_alert BOOLEAN DEFAULT false,
    expiry_date DATE,
    batch_number VARCHAR(128),
    supplier_id VARCHAR(64),
    status VARCHAR(32) DEFAULT 'active',
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(tenant_id, warehouse_id, sku)
);

CREATE INDEX idx_inventory_tenant ON inventory_items(tenant_id);
CREATE INDEX idx_inventory_category ON inventory_items(tenant_id, category);
CREATE INDEX idx_inventory_low_stock ON inventory_items(tenant_id, low_stock_alert);

CREATE TABLE inventory_movements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    inventory_item_id UUID REFERENCES inventory_items(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    adjustment_type VARCHAR(64) NOT NULL,
    quantity INTEGER NOT NULL,
    reference VARCHAR(255),
    user_id UUID REFERENCES users(id),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================================
-- ROUTES
-- ============================================================================

CREATE TABLE routes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255),
    status VARCHAR(32) DEFAULT 'pending',
    driver_id VARCHAR(64),
    driver_name VARCHAR(255),
    vehicle_id VARCHAR(64),
    vehicle_name VARCHAR(255),
    warehouse_id UUID REFERENCES warehouses(id),
    date DATE,
    total_distance_km FLOAT DEFAULT 0,
    total_duration_minutes INTEGER DEFAULT 0,
    total_stops INTEGER DEFAULT 0,
    optimization_score FLOAT DEFAULT 0,
    constraints JSONB DEFAULT '{}',
    metrics JSONB DEFAULT '{}',
    assigned_at TIMESTAMP WITH TIME ZONE,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_routes_tenant ON routes(tenant_id);
CREATE INDEX idx_routes_status ON routes(tenant_id, status);

CREATE TABLE route_stops (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    route_id UUID REFERENCES routes(id) ON DELETE CASCADE,
    sequence INTEGER NOT NULL,
    location JSONB NOT NULL,
    stop_type VARCHAR(32) NOT NULL,
    time_window_start TIME,
    time_window_end TIME,
    estimated_arrival TIMESTAMP WITH TIME ZONE,
    actual_arrival TIMESTAMP WITH TIME ZONE,
    estimated_departure TIMESTAMP WITH TIME ZONE,
    actual_departure TIMESTAMP WITH TIME ZONE,
    shipment_ids TEXT[] DEFAULT '{}',
    status VARCHAR(32) DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(route_id, sequence)
);

-- ============================================================================
-- DRIVERS & VEHICLES
-- ============================================================================

CREATE TABLE drivers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    license_number VARCHAR(128) UNIQUE,
    license_state VARCHAR(64),
    license_expiry DATE,
    status VARCHAR(32) DEFAULT 'active',
    phone VARCHAR(32),
    email VARCHAR(255),
    skills TEXT[] DEFAULT '{}',
    current_vehicle_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_drivers_tenant ON drivers(tenant_id);
CREATE INDEX idx_drivers_status ON drivers(tenant_id, status);

CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    vin VARCHAR(64) UNIQUE,
    license_plate VARCHAR(32) UNIQUE,
    vehicle_type VARCHAR(32) NOT NULL,
    status VARCHAR(32) DEFAULT 'active',
    capacity_cubic_feet FLOAT,
    capacity_weight_kg FLOAT,
    fuel_type VARCHAR(32),
    odometer INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_vehicles_tenant ON vehicles(tenant_id);

-- ============================================================================
-- CUSTOMERS
-- ============================================================================

CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(32),
    whatsapp_phone VARCHAR(32),
    address JSONB,
    account_number VARCHAR(128) UNIQUE,
    status VARCHAR(32) DEFAULT 'active',
    tags TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_customers_tenant ON customers(tenant_id);
CREATE INDEX idx_customers_email ON customers(tenant_id, email);

-- ============================================================================
-- ORDERS
-- ============================================================================

CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    order_number VARCHAR(128) UNIQUE,
    status VARCHAR(64) DEFAULT 'pending',
    items JSONB DEFAULT '[]',
    total_amount NUMERIC(10,2),
    shipping_address JSONB,
    billing_address JSONB,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_orders_tenant ON orders(tenant_id);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_status ON orders(tenant_id, status);

-- ============================================================================
-- CONVERSATIONS & CHAT
-- ============================================================================

CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255),
    status VARCHAR(32) DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_conversations_tenant ON conversations(tenant_id);

CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
    role VARCHAR(32) NOT NULL,
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id);

-- ============================================================================
-- INTEGRATIONS
-- ============================================================================

CREATE TABLE integrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    integration_type VARCHAR(64) NOT NULL,
    name VARCHAR(255),
    config JSONB DEFAULT '{}',
    credentials JSONB DEFAULT '{}',
    status VARCHAR(32) DEFAULT 'inactive',
    last_sync_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(tenant_id, integration_type)
);

CREATE INDEX idx_integrations_tenant ON integrations(tenant_id);

-- ============================================================================
-- WHATSAPP MESSAGES
-- ============================================================================

CREATE TABLE whatsapp_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    from_number VARCHAR(32) NOT NULL,
    to_number VARCHAR(32) NOT NULL,
    message_type VARCHAR(32) DEFAULT 'text',
    content TEXT,
    direction VARCHAR(16) DEFAULT 'outbound',
    status VARCHAR(32) DEFAULT 'sent',
    related_entity_type VARCHAR(64),
    related_entity_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_whatsapp_tenant ON whatsapp_messages(tenant_id);
CREATE INDEX idx_whatsapp_from ON whatsapp_messages(from_number);

-- ============================================================================
-- AUDIT LOGS
-- ============================================================================

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    action VARCHAR(128) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_audit_tenant ON audit_logs(tenant_id);
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);

-- ============================================================================
-- DASHBOARD VIEWS (for performance)
-- ============================================================================

CREATE VIEW dashboard_stats AS
SELECT 
    t.id AS tenant_id,
    COUNT(DISTINCT s.id) FILTER (WHERE s.status IN ('pending', 'in_transit')) AS active_shipments,
    COUNT(DISTINCT s.id) FILTER (WHERE s.status = 'delayed') AS delayed_shipments,
    COUNT(DISTINCT s.id) FILTER (WHERE s.status = 'delivered' AND s.actual_delivery > NOW() - INTERVAL '7 days') AS delivered_this_week,
    COUNT(DISTINCT i.id) FILTER (WHERE i.low_stock_alert = true) AS low_stock_items,
    COUNT(DISTINCT r.id) FILTER (WHERE r.status IN ('pending', 'in_progress')) AS active_routes,
    COUNT(DISTINCT d.id) FILTER (WHERE d.status = 'active') AS active_drivers,
    COUNT(DISTINCT v.id) FILTER (WHERE v.status = 'active') AS active_vehicles
FROM tenants t
LEFT JOIN shipments s ON s.tenant_id = t.id
LEFT JOIN inventory_items i ON i.tenant_id = t.id
LEFT JOIN routes r ON r.tenant_id = t.id
LEFT JOIN drivers d ON d.tenant_id = t.id
LEFT JOIN vehicles v ON v.tenant_id = t.id
GROUP BY t.id;

-- Note: Tenant isolation is enforced at the application layer. All API routes include
-- WHERE tenant_id = $1 in every query. Row-level security can be enabled in production.