import pg from 'pg';
const pool = new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
try {
  const result=await pool.query("insert into public.events(name,event_date,venue,capacity) select $1,$2,$3,$4 where not exists(select 1 from public.events) returning id",['THE COUNTDOWN','2026-12-31','Cheekoo’s Cafe, Tanda',50]);
  console.log(result.rows[0]?'Seeded the current event without ticket categories.':'Existing events preserved. Ticket categories are created in Backyard HQ.');
} finally { await pool.end(); }
