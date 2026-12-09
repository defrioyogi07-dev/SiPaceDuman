const SUPABASE_URL = "https://hwqciqfgvjnxgiivvbhj.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_a-c9vbl6Y9jEQ3QyWHNyWA_IQn78ZYG";

if (!window.supabase || !window.supabase.createClient) {
  throw new Error("Supabase SDK gagal dimuat.");
}

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
