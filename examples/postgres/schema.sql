create table accounts (id text primary key, balance int not null);
insert into accounts values ('ada', 0);
create table payments (event text, account text references accounts, amount int not null);
