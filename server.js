const express = require("express");
const path = require("path");

const app = express();
app.use(express.json({limit:"20kb"}));
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/chat", async (req, res) => {
  try {
    const message = String(req.body.message || "").trim();
    const history = Array.isArray(req.body.history) ? req.body.history.slice(-12) : [];
    if (!message) return res.status(400).json({error:"اكتب سؤالاً أولاً."});
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({error:"لم تتم إضافة مفتاح الذكاء الاصطناعي إلى إعدادات الخادم بعد."});
    }

    const safeHistory = history
      .filter(item => item && ["user","assistant"].includes(item.role) && typeof item.content === "string")
      .map(item => ({role:item.role, content:item.content.slice(0,4000)}));

    const response = await fetch("https://api.openai.com/v1/responses", {
      method:"POST",
      headers:{
        "Authorization":`Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type":"application/json"
      },
      body:JSON.stringify({
        model:"gpt-4.1-mini",
        instructions:"أنت Beshr.ai، مساعد ذكي ودود. أجب باللغة العربية ما لم يطلب المستخدم لغة أخرى. كن واضحاً ومفيداً ومناسباً لجميع الأعمار. إذا لم تعرف الإجابة فقل ذلك بوضوح.",
        input:[...safeHistory, {role:"user", content:message}]
      })
    });
    const data = await response.json();
    if (!response.ok) {
      console.error("OpenAI API error:", data);
      return res.status(502).json({error:"لم يتمكن المساعد من الإجابة الآن. تحقق من إعدادات واجهة الذكاء الاصطناعي وحاول مجدداً."});
    }
    const answer = data.output
      ?.flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n") || "لم أتمكن من إنشاء إجابة. حاول مرة أخرى.";
    res.json({answer});
  } catch (error) {
    console.error(error);
    res.status(500).json({error:"حدث خطأ في الخادم. حاول لاحقاً."});
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Beshr.ai running on port ${port}`));
