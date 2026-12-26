// SUG Library - Supabase Configuration

const SUPABASE_URL = "https://hwahznqsyrfofwuloxer.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_TmS5kZsDY_zjXG_-UmDynA_zopqz7aL";

// Initialize Supabase
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

// Make client available to other JavaScript files
window.supabaseClient = supabaseClient;

console.log("SUG Library Supabase Connected Successfully!");