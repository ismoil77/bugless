-- Ready test database of the demo shop: the same orders as seed.json.
-- In a real project: pg_dump --inserts --no-owner --no-acl (rules/stand.md).
CREATE TABLE public.orders (
  id serial PRIMARY KEY,
  customer text NOT NULL,
  amount numeric(12, 0) NOT NULL
);
INSERT INTO public.orders (id, customer, amount) VALUES (1, 'Алишер Каримов', 120000);
INSERT INTO public.orders (id, customer, amount) VALUES (2, 'Дилноза Юсупова', 45000);
INSERT INTO public.orders (id, customer, amount) VALUES (3, 'ООО «Тест»', 300000);
SELECT pg_catalog.setval('public.orders_id_seq', 3, true);
