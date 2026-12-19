-- OPTIONAL demo data (3 sawmills, 2 factories, sample batches, a sale, readings, bats).
-- Run AFTER 001_schema.sql. These demo users cannot log in; they just let the admin
-- dashboard and public verify page show data. Try: select public.verify_bat('WB-DEMO0001');
-- Remove later with the cleanup block at the bottom.

do $$
declare
  s1 uuid := '11111111-1111-1111-1111-111111111111';
  s2 uuid := '11111111-1111-1111-1111-222222222222';
  s3 uuid := '11111111-1111-1111-1111-333333333333';
  f1 uuid := '22222222-2222-2222-2222-111111111111';
  f2 uuid := '22222222-2222-2222-2222-222222222222';
  l1 uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  l2 uuid := 'aaaaaaaa-0000-0000-0000-000000000002';
  l3 uuid := 'aaaaaaaa-0000-0000-0000-000000000003';
  l4 uuid := 'aaaaaaaa-0000-0000-0000-000000000004';
  b1 uuid := 'bbbbbbbb-0000-0000-0000-000000000001';
  b2 uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  u uuid;
begin
  foreach u in array array[s1,s2,s3,f1,f2] loop
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
    values ('00000000-0000-0000-0000-000000000000', u, 'authenticated','authenticated',
            'demo-'||substr(u::text,1,8)||'-'||substr(u::text,25)||'@example.invalid',
            crypt('not-a-real-password', gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}','{}', now(), now())
    on conflict (id) do nothing;
  end loop;

  insert into public.profiles (id,role,name,phone,business_name,village,approved) values
    (s1,'sawmill','Bashir Ahmad','+910000000001','Bashir Saw Mill','Bijbehara',true),
    (s2,'sawmill','Ghulam Nabi','+910000000002','Nabi Timber Works','Sangam',true),
    (s3,'sawmill','Mushtaq Lone','+910000000003','Lone Saw Mill','Halmulla',true),
    (f1,'factory','Majid Dar','+910000000004','Majid Willow Bats','Sempora',true),
    (f2,'factory','Irfan Mir','+910000000005','Mir Cricket Works','Charsoo',true)
  on conflict (id) do nothing;

  insert into public.logs (id,sawmill_id,source_village,tree_owner,girth_cm,length_cm,volume_cm3,est_clefts,logged_on) values
    (l1,s1,'Kokernag','Abdul Rashid',150,300,421875,21,current_date-40),
    (l2,s1,'Dooru','Farooq Wani',120,280,252000,12,current_date-40),
    (l3,s1,'Achabal','Manzoor Bhat',180,250,506250,25,current_date-40),
    (l4,s2,'Sangam','Showkat Malik',160,260,416000,22,current_date-10)
  on conflict (id) do nothing;

  insert into public.batches (id,code,sawmill_id,cleft_count,grade_a,grade_b,grade_c,created_on) values
    (b1,'WT-2026-DEMO01',s1,58,17,23,18,current_date-38),
    (b2,'WT-2026-DEMO02',s2,22,7,9,6,current_date-8)
  on conflict (id) do nothing;

  insert into public.batch_logs (id,batch_id,log_id,sawmill_id) values
    (gen_random_uuid(),b1,l1,s1),(gen_random_uuid(),b1,l2,s1),(gen_random_uuid(),b1,l3,s1),
    (gen_random_uuid(),b2,l4,s2)
  on conflict do nothing;

  insert into public.sales (id,batch_id,seller_id,buyer_id,quantity,price_per_cleft,total,paid_amount,status,notes,sold_on,confirmed_at) values
    ('cccccccc-0000-0000-0000-000000000001',b1,s1,f1,40,450,18000,10000,'confirmed','Demo sale',current_date-35,now()-interval '34 days')
  on conflict (id) do nothing;

  insert into public.seasoning_readings (id,batch_id,factory_id,moisture_pct,target_pct,read_on) values
    (gen_random_uuid(),b1,f1,22,14,current_date-30),
    (gen_random_uuid(),b1,f1,19,14,current_date-20),
    (gen_random_uuid(),b1,f1,16,14,current_date-10),
    (gen_random_uuid(),b1,f1,13.5,14,current_date-2);

  insert into public.bats (id,code,batch_id,maker_id,model,weight_g,made_on) values
    (gen_random_uuid(),'WB-DEMO0001',b1,f1,'English Willow Grade A',1180,current_date-1),
    (gen_random_uuid(),'WB-DEMO0002',b1,f1,'English Willow Grade A',1165,current_date-1)
  on conflict (code) do nothing;
end $$;

-- Cleanup (run when you no longer want demo data):
-- delete from public.audit_events;
-- delete from public.bats; delete from public.seasoning_readings; delete from public.sales;
-- delete from public.batch_logs; delete from public.batches; delete from public.logs;
-- delete from auth.users where email like 'demo-%@example.invalid';
