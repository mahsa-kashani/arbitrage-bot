import axios from "axios";

const BOT = process.env.TELEGRAM_BOT_TOKEN;
const CHAT = process.env.TELEGRAM_CHAT_ID;

export async function notifyTelegram(text) {
  if (!BOT || !CHAT) {
    console.warn("Telegram env vars missing, skip notify");
    return;
  }
  const url = `https://api.telegram.org/bot${BOT}/sendMessage`;
  await axios.post(
    url,
    {
      chat_id: CHAT,
      text,
      parse_mode: "HTML",
    },
    { timeout: 5000 }
  );
}
