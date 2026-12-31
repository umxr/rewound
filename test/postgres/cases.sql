-- numbers
select 1 + 2, 7 / 2, -7 / 2, 7 % 3, -7 % 3, 7.0 / 2, 1 / 3.0, 2 ^ 10, 10 - 3 - 2, 2 + 3 * 4
select 1/0
select 2147483647 + 1
select 9223372036854775807 + 1
select 0.1 + 0.2, 0.1::float8 + 0.2::float8, 1e10, 1.50 * 2, 100.00 / 3, 1::numeric(10,2), 3.14159::numeric(4,2)
select round(2.5), round(-2.5), round(2.5::float8), round(1.2345, 2), trunc(1.999, 1), ceil(1.1), floor(-1.1), abs(-5), sign(-3.2), mod(10, 3)
select sqrt(2), sqrt(4::float8), power(2, 10), exp(0), ln(1), pi(), 5 & 3, 5 | 3, 5 # 3, ~5, 1 << 4, 256 >> 2
select 12345.678::numeric(6,2)
select '12abc'::int
select 1.5::int, 2.5::int, -1.5::int, 2.5::float8::int, '42'::bigint, 'NaN'::float8, 'Infinity'::float8, 1e300::float8 * 10, 123456789012::float8, 0.000001::float8, 1e-7::float8, 1e15::float8, 1e16::float8
select 1.0::float4, 3.4028235e38::float4, 0.1::float4, 0.1::float4::float8, 16777217::float4
select greatest(1, 5, 3), least(1, null, 3), coalesce(null, 2, 3), nullif(1, 1), nullif(1, 2)
select 1 = 1, 1 <> 2, 1 < 2, null = null, null is null, 1 is distinct from null, null is not distinct from null, not true, true and null, false and null, true or null
select 5 between 1 and 10, 5 not between 1 and 3, 3 in (1, 2, 3), 3 not in (1, 2), 3 in (1, null), 1 = any(array[1, 2]), 1 = all(array[1, 1]), 5 > any('{1,9}'::int[])
select to_char(1234.5, 'FM9,999.00'), to_char(12, '0000'), to_char(-1.5, '999.99'), to_char(0.5, 'FM0.00')
select 5::smallint + 1::smallint, 32767::smallint + 1::smallint
select sum(x), avg(x), min(x), max(x), count(x), count(*) from (values (1), (2), (null), (4)) t(x)
select sum(x::bigint), sum(x::numeric), avg(x::float8), stddev(x), variance(x) from (values (1), (2), (4)) t(x)
select 10::int8 * 3, 10::int4 * 3.5, 5 / 2::float8, 1 + '2', '3' + 4

-- text
select 'a' || 'b', 'a' || 1, 1 || 'a', upper('abc'), lower('AB'), length('héllo'), char_length('abc'), octet_length('é'), initcap('hello big world')
select trim('  a '), ltrim('xxa', 'x'), rtrim('axx', 'x'), btrim('xyaxy', 'xy'), trim(both 'x' from 'xax'), trim(leading from '  b')
select substring('hello' from 2 for 3), substring('hello', 2), substr('hello', 0, 3), left('hello', 2), left('hello', -2), right('hello', 2), right('hello', -2), substring('foobar' from 'o.b')
select replace('aXbX', 'X', '-'), split_part('a,b,c', ',', 2), split_part('a,b,c', ',', -1), position('l' in 'hello'), strpos('hello', 'z'), repeat('ab', 3), reverse('abc'), lpad('7', 3, '0'), rpad('a', 3, 'xy'), lpad('hello', 2)
select concat('a', null, 1, true), concat_ws('-', 'a', null, 'b'), format('%s is %I and %L', 'x', 'My Col', 'it''s'), quote_literal('a''b'), quote_ident('select'), quote_ident('abc'), md5('') is not null
select 'abc' like 'a%', 'abc' like '_b_', 'abc' not like 'b%', 'ABC' ilike 'abc', 'a%c' like 'a\%c', 'abc' like 'abcd', '' like '%', 'abc' ~ '^a.c$', 'abc' ~* 'B', 'abc' !~ 'x'
select regexp_replace('hello world', 'o', '0'), regexp_replace('hello world', 'o', '0', 'g'), regexp_replace('John Smith', '(\w+) (\w+)', '\2, \1'), regexp_match('foo123', '([a-z]+)(\d+)'), regexp_split_to_array('a1b2c', '\d')
select 'abc'::varchar(2), 'abc'::char(5), 'a '::char(3) = 'a', 'x'::char(3) || 'y', length('ab '::char(5))
select E'a\nb', $$do'llar$$, 'it''s'
select ascii('A'), chr(65), translate('12345', '143', 'ax'), encode('abc'::bytea, 'hex'), encode('abc'::bytea, 'base64'), decode('616263', 'hex'), '\x01ff'::bytea, starts_with('abc', 'ab')
select 'b' > 'a', 'B' < 'a' collate "C", 'abc' < 'abd', 'a' = 'a '
select string_to_array('a,b,,c', ','), string_to_array('a,b,,c', ',', ''), array_to_string(array[1, null, 3], ','), array_to_string(array[1, null, 3], ',', '*')
select 'yes'::bool, 'off'::bool, 't'::bool, 'maybe'::bool
select true::text, false::int, 1::bool, 'abc'::text::name

-- time
select '2024-02-29'::date, '2024-02-29'::date + 1, '2024-03-01'::date - '2024-02-01'::date, '2024-01-31'::date + interval '1 month', date '2024-01-01' - 1
select '2024-01-01 12:34:56.789'::timestamp, '2024-01-01T12:34:56Z'::timestamptz, '2024-01-01 12:00:00+02'::timestamptz, '2024-01-01'::timestamptz
select timestamp '2024-01-02 10:00' - timestamp '2024-01-01 08:30', timestamptz '2024-01-01 00:00Z' + interval '1 day 2 hours', interval '1 year 2 mons 3 days 04:05:06.7'
select interval '90 minutes', interval '1 week', interval '-1 day', interval 'P1DT2H', interval '2 days' * 3, interval '1 day' / 2, interval '1 hour' + interval '30 min', make_interval(days => 3)
select extract(year from timestamp '2024-05-06 07:08:09.5'), extract(month from date '2024-05-06'), extract(epoch from timestamptz '2024-01-01Z'), extract(dow from date '2024-05-05'), extract(isodow from date '2024-05-05'), extract(week from date '2024-01-01'), extract(second from timestamp '2024-05-06 07:08:09.5'), extract(epoch from interval '1 day 1 hour'), extract(doy from date '2024-12-31'), extract(quarter from date '2024-05-06')
select date_trunc('month', timestamp '2024-05-06 07:08:09'), date_trunc('hour', timestamptz '2024-05-06 07:08:09Z'), date_trunc('week', timestamp '2024-05-09'), date_part('day', timestamp '2024-05-06')
select age(timestamp '2024-05-06', timestamp '2023-01-01'), to_timestamp(1700000000), to_char(timestamp '2024-05-06 17:08:09', 'YYYY-MM-DD HH24:MI:SS'), to_char(timestamp '2024-05-06 17:08:09', 'Mon DD, YYYY HH12:MI AM'), to_char(date '2024-05-06', 'Day DDD')
select '2024-13-01'::date
select '2024-02-30'::date
select 'hello'::timestamp
select timestamptz '2024-01-01 00:00Z' at time zone 'UTC', timestamp '2024-01-01' at time zone 'UTC', '10:30'::time, '10:30:15.5'::time, make_date(2024, 2, 3)
select date '2024-01-01' < timestamp '2024-01-01 00:00:01', timestamp '2024-01-01' = date '2024-01-01', 'infinity'::timestamptz > now(), '-infinity'::date

-- lists and json
select array[1, 2, 3], (array[1, 2, 3])[2], (array[1, 2, 3])[2:3], array['a', null, 'b c', '"q"'], '{}'::int[], '{1,2,NULL}'::int[], array[[1, 2], [3, 4]], array_length(array[1, 2, 3], 1), cardinality('{}'::int[]), array_length('{}'::int[], 1)
select array[1, 2] || 3, 0 || array[1], array[1] || array[2, 3], array_append(array[1], 2), array_prepend(0, array[1]), array_remove(array[1, 2, 1], 1), array_position(array['a', 'b'], 'b'), array[1, 2] @> array[1], array[1] <@ array[1, 2], array[1, 2] && array[2, 3], array_cat(array[1], array[2])
select '{"a": 1, "b": [1, 2, {"c": null}]}'::jsonb, '{"b":1,  "a":2, "a":3}'::jsonb, '{"b":1,  "a":2, "a":3}'::json, '[1, "x", true, null, 1.50]'::jsonb
select '{"a": {"b": 5}}'::jsonb -> 'a', '{"a": {"b": 5}}'::jsonb -> 'a' -> 'b', '{"a": {"b": "x"}}'::jsonb -> 'a' ->> 'b', '[10, 20]'::jsonb -> 1, '[10, 20]'::jsonb -> -1, '{"a": {"b": 5}}'::jsonb #> '{a,b}', '{"a": {"b": "5"}}'::jsonb #>> '{a,b}', '{"a": null}'::jsonb ->> 'a'
select '{"a":1,"b":2}'::jsonb @> '{"a":1}', '{"a":1}'::jsonb <@ '{"a":1,"b":2}', '{"a":1}'::jsonb ? 'a', '{"a":1}'::jsonb ?| array['x', 'a'], '{"a":1}'::jsonb ?& array['x', 'a'], '{"a":1}'::jsonb || '{"b":2}', '{"a":1,"b":2}'::jsonb - 'a', '[1,2,3]'::jsonb - 1, '{"a":{"b":1}}'::jsonb #- '{a,b}'
select jsonb_set('{"a":1}', '{a}', '2'), jsonb_set('{"a":{"b":1}}', '{a,c}', '"x"'), jsonb_set('{"a":1}', '{z}', '2', false), jsonb_build_object('a', 1, 'b', array[1, 2], 'c', null), jsonb_build_array(1, 'a', null), json_build_object('a', 1, 'b', 'x'), to_jsonb('hi'::text), to_json(array[1, 2]), row_to_json(row(1, 'a'))
select jsonb_typeof('1'), jsonb_typeof('"a"'), jsonb_typeof('null'), jsonb_typeof('[]'), jsonb_array_length('[1,2]'), jsonb_strip_nulls('{"a":null,"b":1}'), jsonb_pretty('{"a":[1,2]}')
select * from jsonb_array_elements('[1, {"a": 2}]')
select * from jsonb_each('{"a": 1, "b": "x"}')
select key, value from jsonb_each_text('{"a": 1, "b": "x"}')
select * from jsonb_to_recordset('[{"a": 1, "b": "x"}, {"a": 2}]') as t(a int, b text)
select '{bad'::jsonb
select string_agg(x::text, '-' order by x desc) from generate_series(1, 3) x
select jsonb_agg(x), json_agg(x), array_agg(x), bool_and(x > 0), bool_or(x > 2), jsonb_object_agg('k' || x, x) from generate_series(1, 3) x
select array_agg(x) from generate_series(1, 0) x
select unnest(array[1, 2]), 'x'
select * from unnest(array[1, 2], array['a', 'b', 'c']) as t(n, s)
select * from unnest(array['a', 'b']) with ordinality as t(s, i)
select '{1,2'::int[]
select '{"a": 1}'::jsonb = '{"a": 1.0}'::jsonb, '[1,2]'::jsonb < '[1,3]'::jsonb, ('{"n": 5}'::jsonb ->> 'n')::int + 1, '{"a":[1,2]}'::jsonb -> 'a' @> '2'

-- queries
create table people (id int primary key, name text not null, boss int references people, pay numeric(10,2), born date)
insert into people values (1, 'Ann', null, 5000, '1980-01-01'), (2, 'Bob', 1, 3000.5, '1990-02-02'), (3, 'Cid', 1, 3500, null), (4, 'Dee', 2, 2000, '2000-03-03')
select * from people order by id
select p.name, b.name as boss from people p left join people b on b.id = p.boss order by p.id
select b.name, count(*), sum(p.pay) from people p join people b on p.boss = b.id group by b.name having count(*) > 1
select name from people where pay > (select avg(pay) from people) order by pay desc
select name from people p where exists (select 1 from people where boss = p.id) order by 1
select name from people where id in (select boss from people) order by name
select name from people where id not in (select boss from people)
select name, rank() over (order by pay desc), row_number() over (order by id), sum(pay) over (order by id), lag(name) over (order by id), lead(name, 1, '-') over (order by id), first_value(name) over (partition by boss order by id) from people order by id
select name, pay, avg(pay) over (partition by boss) from people order by id
select distinct boss from people order by boss nulls first
select distinct on (boss) boss, name from people order by boss, pay desc
select name from people order by pay desc limit 2 offset 1
select name from people order by born desc
select name from people order by born nulls first limit 1
with recursive t(id, name, depth) as (select id, name, 0 from people where boss is null union all select p.id, p.name, t.depth + 1 from people p join t on p.boss = t.id) select * from t order by depth, id
with recursive n as (select 1 as i union all select i + 1 from n where i < 5) select sum(i) from n
with rich as (select * from people where pay > 3000) select count(*) from rich
select id from people union select 9 order by id desc
select 1 union all select 1 union all select 2
select id from people except select boss from people order by id
select id from people intersect select boss from people order by id
select case when pay > 3000 then 'high' when pay is null then '?' else 'low' end as level, count(*) from people group by 1 order by 1
select case boss when 1 then 'one' else 'other' end from people order by id
select count(*) filter (where pay > 3000), count(distinct boss), count(boss) from people
select a.id, b.id from people a cross join people b where a.id < b.id and a.boss = b.boss
select * from people a natural join people b order by a.id limit 1
select id, name from people a join people b using (id, name) order by id limit 1
select p.id, l.n from people p, lateral (select count(*) as n from people where boss = p.id) l order by p.id
select generate_series(1, 3), generate_series(1, 2)
select * from generate_series(1, 10, 4) as g(n)
select * from generate_series('2024-01-01'::timestamp, '2024-01-03', '1 day')
select x, y from (values (1, 'a'), (2, 'b')) as t(x, y) where x > 1
values (1, 'a'), (2, 'b')
select nosuch from people
select people.nosuch from people
select x.id from people
select id from people a join people b on a.id = b.id
select name, count(*) from people
select sum(count(*)) from people
select substr(1, 'a', 2)
select md5(''), md5('hello world'), md5(repeat('a', 100))
select * from nosuch
select nosuch(1)
select name + 1 from people
select 'a' = 1
select * from people where name = 1
select * from people where count(*) > 1
select 1 where 1
select (select id from people)
select (select 1, 2)
select id from people group by name
select 1 union select 'a'
select 1, 2 union select 3
select id as a from people order by a + 0 desc limit 1
select name as id from people order by id
select sum(pay) s from people group by boss order by s
select max(name), min(born) from people
select row(1, 'a') = row(1, 'a'), (1, 2) < (1, 3), (1, 2) in ((1, 2), (3, 4))
select (p).name from people p where id = 1
select count(*) from people where born is null or born > '1985-01-01'
select name from people where name ilike '%E%' or name like 'A%' order by name
select ntile(2) over (order by id), dense_rank() over (order by boss), percent_rank() over (order by id) from people
select id, sum(id) over (rows between unbounded preceding and current row), count(*) over () from people order by id
select sum(pay) over w, avg(pay) over w from people window w as (partition by boss) order by 1
select string_agg(name, ', ' order by name) from people group by boss order by 1

-- changes
create table items (id serial primary key, sku text unique, n int not null default 0, note text, tags text[] default '{}', made timestamptz default '2024-01-01Z')
insert into items (sku) values ('a') returning *
insert into items (sku, n) values ('b', 2), ('c', 3) returning id, sku, n * 2 as double
insert into items (sku) values ('a')
insert into items (sku, n) values ('d', null)
insert into items (sku) values ('a') on conflict do nothing
insert into items (sku, n) values ('a', 5) on conflict (sku) do update set n = items.n + excluded.n returning id, n
insert into items (sku, n) values ('a', 5) on conflict (sku) do update set n = 100 where items.n > 1000 returning id
insert into items (sku, n) values ('z', 1), ('z', 2) on conflict (sku) do update set n = excluded.n
insert into items (sku, n) values ('q', 1) on conflict (n) do nothing
insert into items (sku) select 'gen' || i from generate_series(1, 2) i returning id, sku
insert into items default values returning id, n
insert into items (nosuch) values (1)
insert into items (id, sku) values (1)
insert into items (id) values (1, 2)
insert into items (n) values ('x')
insert into items (sku, n) values ('t', default) returning n
update items set n = n + 1, note = 'x' where sku = 'a' returning id, n, note
update items set n = x.v from (values ('b', 20), ('c', 30)) x(k, v) where sku = x.k returning sku, n
update items set (n, note) = (7, 'seven') where sku = 'b' returning n, note
update items set (n, note) = (select 8, 'eight') where sku = 'b' returning n, note
update items set nosuch = 1
update items set n = null where sku = 'a'
update items set sku = 'b' where sku = 'a'
update items set tags = array_append(tags, 'new') where sku = 'a' returning tags
delete from items where sku = 'c' returning sku
delete from items using (values ('b')) v(k) where sku = v.k
delete from items where id = 99999
with gone as (delete from items where sku = 'a' returning *) insert into items (sku, n) select 'was-a', n from gone returning sku, n
with a as (insert into items (sku) values ('w1') returning id), b as (insert into items (sku) values ('w2') returning id) select (select count(*) from a), (select count(*) from b), (select count(*) from items where sku like 'w_')
select count(*), sum(n) from items
select currval('items_id_seq') > 3, nextval('items_id_seq') > 4
truncate items
select count(*) from items
truncate items restart identity
insert into items (sku) values ('first') returning id

-- constraints
create table teams (id int primary key, name varchar(5) not null, size int check (size between 1 and 9), constraint big_enough check (length(name) > 1), unique (name, size))
insert into teams values (1, 'reds', 3)
insert into teams values (1, 'blue', 3)
insert into teams values (2, 'reds', 3)
insert into teams values (2, 'reds', null), (3, 'reds', null)
insert into teams values (4, 'x', 1)
insert into teams values (4, 'toolong', 1)
insert into teams values (4, 'ok', 10)
insert into teams values (null, 'ok', 1)
create table members (id int primary key, team int references teams (id) on delete cascade, lead int references teams on delete set null, other int references teams)
insert into members values (1, 1, 2, null), (2, 1, null, 3)
insert into members values (3, 99, null, null)
delete from teams where id = 3
delete from teams where id = 1
select * from members
delete from teams where id = 2
update teams set id = 30 where id = 3
drop table teams
drop table nosuch
drop table if exists nosuch
create table teams (id int)
create table if not exists teams (id int)
create table bad (a int references nosuch)
create table bad (a int references members (team))
create table bad (a int, a text)
create table bad (a nosuchtype)
create table bad (a int primary key, b int primary key)
drop table teams cascade
insert into members values (7, null, null, 12345)
create table d1 (id int primary key)
create table d2 (id int, d int references d1 deferrable initially deferred)
begin
insert into d2 values (1, 5)
insert into d1 values (5)
commit
begin
insert into d2 values (1, 6)
commit
select * from d2

-- schema changes
create table t (a int, b text)
insert into t values (1, 'x'), (2, 'y')
alter table t add column c int default 7
select * from t order by a
alter table t add column d int not null
alter table t add column d serial
select a, d from t order by a
alter table t rename column b to bb
select bb from t order by a
alter table t alter column a type text
select a || '!' from t order by a
alter table t alter column bb type int
alter table t alter column a type int using a::int
alter table t drop column c
select * from t order by a
alter table t add constraint pos check (a > 1)
alter table t add constraint pos check (a > 0)
insert into t values (0, 'z')
alter table t drop constraint pos
alter table t drop constraint pos
alter table t alter column bb set not null
insert into t (a) values (5)
alter table t alter column bb set default 'dflt'
insert into t (a) values (5) returning bb
alter table t add primary key (a)
insert into t (a) values (5)
alter table t rename to t2
select count(*) from t2
select count(*) from t
create index on t2 (lower(bb))
create unique index t2_low on t2 (lower(bb))
insert into t2 (a, bb) values (6, 'DFLT')
create unique index part on t2 (bb) where a > 100
insert into t2 (a, bb) values (101, 'p'), (102, 'q')
insert into t2 (a, bb) values (103, 'p')
drop index part
drop index part
create view v as select a, bb from t2 where a < 100
select * from v order by a
drop table t2
drop view v
create type mood as enum ('sad', 'ok', 'happy')
create table m (id int, x mood)
insert into m values (1, 'ok'), (2, 'sad'), (3, 'happy')
select * from m order by x
select * from m where x > 'sad' order by id
insert into m values (4, 'angry')
alter type mood add value 'angry'
insert into m values (4, 'angry')
select array_agg(x order by id), 'ok'::mood = 'ok', max(x) from m
create table g (a int, b int generated always as (a * 2) stored)
insert into g (a) values (4) returning *
update g set a = 5 returning *
insert into g values (1, 2)
create table idn (id int generated always as identity, idd bigint generated by default as identity, x int)
insert into idn (x) values (1), (2) returning *
insert into idn (id, x) values (5, 1)
insert into idn (id, x) overriding system value values (5, 1) returning id
create table copy as select * from g
select * from copy
create sequence s start 10 increment 5
select nextval('s'), nextval('s'), currval('s'), setval('s', 100), nextval('s')
select nextval('nosuch')
create table "Mixed Case" ("Id" int, "select" text)
insert into "Mixed Case" values (1, 'x') returning "Id", "select"
select id from "Mixed Case"
create schema other
create table other.t (a int)
insert into other.t values (1)
select * from other.t
drop schema other
drop schema other cascade

-- transactions
create table k (id int primary key, v int)
begin
insert into k values (1, 1)
savepoint a
insert into k values (2, 2)
rollback to a
insert into k values (3, 3)
select * from k order by id
insert into k values (3, 3)
select * from k
rollback to a
select * from k order by id
release a
commit
select * from k order by id
begin
select 1/0
select 1
commit
select count(*) from k
rollback
begin isolation level repeatable read
show transaction_isolation
select 1
set transaction isolation level serializable
rollback
begin read only
insert into k values (9, 9)
rollback
savepoint x
begin
create table made_in (a int)
insert into made_in values (1)
rollback
select * from made_in
begin
set local statement_timeout = 1234
show statement_timeout
commit
show statement_timeout
set nosuch = 1
show nosuch
set application_name = 'me'
show application_name
prepare p(int) as select $1 + 1 as n
execute p(4)
execute nosuch
deallocate p
execute p(1)
select current_database(), current_schema(), current_user, pg_typeof(1.5), pg_typeof('a'::text), pg_typeof(null)

-- introspection
create table film (id serial primary key, title varchar(50) not null unique, year int2, price numeric(5,2) default 1.5, ok bool default true, tags text[], info jsonb, constraint y check (year > 1900))
create table seat (id bigint primary key, film int not null references film (id) on delete cascade)
create index seat_film on seat (film)
select table_name, table_type from information_schema.tables where table_schema = 'public' order by 1
select column_name, ordinal_position, column_default, is_nullable, data_type, character_maximum_length, numeric_precision, numeric_scale, udt_name from information_schema.columns where table_name = 'film' order by ordinal_position
select c.relname, a.attname, a.attnum, t.typname, a.attnotnull from pg_class c join pg_attribute a on a.attrelid = c.oid join pg_type t on t.oid = a.atttypid where c.relname in ('film', 'seat') and a.attnum > 0 order by 1, 3
select conname, contype, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'seat'::regclass and contype <> 'n' order by conname
select tc.constraint_name, tc.constraint_type, kcu.column_name from information_schema.table_constraints tc join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name where tc.table_name in ('film', 'seat') order by 1
select i.relname, ix.indisunique, ix.indisprimary, array_agg(a.attname order by a.attnum) from pg_index ix join pg_class i on i.oid = ix.indexrelid join pg_class t on t.oid = ix.indrelid join pg_attribute a on a.attrelid = t.oid and a.attnum = any(ix.indkey) where t.relname in ('film', 'seat') group by 1, 2, 3 order by 1
select indexname, indexdef from pg_indexes where tablename = 'seat' order by 1
select 'film'::regclass, 'film'::regclass::text, to_regclass('nosuch') is null, 'nosuch'::regclass
select tablename from pg_tables where schemaname = 'public' order by 1
select nspname from pg_namespace where nspname in ('public', 'pg_catalog') order by 1
select format_type(a.atttypid, a.atttypmod) from pg_attribute a where attrelid = 'film'::regclass and attnum > 0 order by attnum
