import { config } from "dotenv";

// Đọc .env.local trước (dev), rồi .env (nếu có). Biến đã có sẵn trong môi trường không bị ghi đè.
config({ path: [".env.local", ".env"], quiet: true });
