-- The marketplace shipped without RLS, so anyone could rewrite the drug list
-- the page shows, set their own balance, or read every buyer's visitor ID.
-- Now the drug list is read-only and everything else goes through functions.
-- The voice service already called purchase_drug(); it did not exist.

ALTER TABLE drugs ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON drugs, marketplace_users, purchases FROM anon, authenticated;
GRANT SELECT ON drugs TO anon, authenticated;
CREATE POLICY "Public read drugs" ON drugs FOR SELECT USING (true);

-- A new visitor starts with the table's default balance.
CREATE FUNCTION marketplace_balance(p_user_id TEXT)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO marketplace_users (user_id) VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN (SELECT token_balance FROM marketplace_users WHERE user_id = p_user_id);
END;
$$;

CREATE FUNCTION purchase_history(p_user_id TEXT)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT COALESCE(jsonb_agg(
        to_jsonb(p) || jsonb_build_object('drugs', jsonb_build_object(
            'name', d.name, 'description', d.description, 'price', d.price))
        ORDER BY p.purchase_date DESC), '[]'::jsonb)
      FROM purchases p JOIN drugs d ON d.id = p.drug_id
     WHERE p.user_id = p_user_id;
$$;

-- One row, not a JSON object: the voice service's client library reads an
-- object with a "message" key as an error.
CREATE FUNCTION purchase_drug(p_user_id TEXT, p_drug_name TEXT, p_quantity INTEGER)
RETURNS TABLE (success BOOLEAN, message TEXT, new_balance INTEGER, total_cost INTEGER)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    drug    drugs;
    balance INTEGER;
    cost    BIGINT;
BEGIN
    PERFORM marketplace_balance(p_user_id);

    -- Both rows stay locked until the purchase is recorded, so two purchases
    -- cannot spend the same tokens or sell the same unit.
    SELECT * INTO drug FROM drugs WHERE lower(name) = lower(p_drug_name) FOR UPDATE;
    SELECT token_balance INTO balance FROM marketplace_users WHERE user_id = p_user_id FOR UPDATE;
    cost := drug.price::BIGINT * p_quantity;

    success := false;
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        message := 'Quantity must be greater than 0';
    ELSIF drug.id IS NULL THEN
        message := format('Drug "%s" not found in marketplace', p_drug_name);
    ELSIF drug.stock < p_quantity THEN
        message := format('Insufficient stock. Only %s units available', drug.stock);
    ELSIF balance < cost THEN
        message := format('Insufficient tokens. Need %s, have %s', cost, balance);
    ELSE
        UPDATE marketplace_users SET token_balance = balance - cost WHERE user_id = p_user_id;
        UPDATE drugs SET stock = stock - p_quantity WHERE id = drug.id;
        INSERT INTO purchases (user_id, drug_id, quantity, total_cost)
        VALUES (p_user_id, drug.id, p_quantity, cost);

        success := true;
        message := format('Successfully purchased %s unit(s) of %s for %s tokens', p_quantity, drug.name, cost);
        new_balance := balance - cost;
        total_cost := cost;
    END IF;
    RETURN NEXT;
END;
$$;

NOTIFY pgrst, 'reload schema';
