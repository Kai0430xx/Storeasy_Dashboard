import { manualPages } from "./manual-content";

const topics = manualPages.flatMap(page =>
  page.topics.filter(topic => topic.title !== "右下角操作助理")
    .map(topic => ({ ...topic, page: page.title })),
);

const normalize = (text: string) => text.normalize("NFKC").toLowerCase()
  .replace(/[\s\p{P}]/gu, "");

const keywords = [
  "轉倉", "轉入", "轉出", "空倉", "撤銷", "承租", "續約", "退租",
  "待收款", "未付款", "確認收款", "收款", "歷史kpi", "kpi", "匯入",
  "盤點", "據點", "候補", "目標", "轉介", "權限", "排序", "活動",
  "待辦", "日曆", "通知", "開幕月份", "編輯", "租期",
];

export function operationHelp(questions: string[]) {
  const latest = normalize(questions.at(-1) ?? "");
  const recent = normalize(questions.slice(-3).join(" "));
  const currentTerms = keywords.filter(term => latest.includes(term));
  const context = currentTerms.some(term => !["空倉", "據點", "撤銷", "編輯", "租期"].includes(term))
    ? latest : recent;

  const enteredFirst = context.includes("轉入") && /先|已|找不到|選不到|不能選/.test(context);
  if (enteredFirst && /轉出|空倉|同據點|同店|同一間|下一步|接下來/.test(context)) {
    const answer = "如果新倉已轉入成功、倉號和租期都正確，且舊倉仍是已出租，請在舊倉點「轉出」→「轉至其它據點」。即使是同一據點，這個選項也可完成舊倉轉出，無需再選目的倉。完成後核對舊倉為空倉、新倉仍為已出租。\n\n兩筆會各自保留在異動紀錄；如需撤銷，請分開處理，並先確認各倉位沒有後續異動。";
    const undo = "這是兩筆獨立的轉倉異動。到「異動紀錄」找要撤銷的那一筆，確認它仍是該倉位最後一筆異動，再點「撤銷」。如果兩筆都要撤銷，請分別核對並操作。如果系統顯示不能撤銷，請主管查核兩間倉位的紀錄。";
    return {
      answer: latest.includes("撤銷") ? undo : answer,
      reference: "營運總覽 › 右下角操作助理",
      passages: [answer, undo],
    };
  }

  const terms = keywords.filter(term => context.includes(term));
  const matches = topics.map(topic => ({
    topic,
    score: terms.reduce((score, term) =>
      score + (normalize(topic.title).includes(term) ? 4 :
        normalize([...topic.steps, topic.result].join(" ")).includes(term) ? 1 : 0), 0),
  })).filter(match => match.score >= 4).sort((a, b) => b.score - a.score);
  const top = matches[0]?.topic;
  if (!top) return {
    answer: "請告訴我你在哪個頁面、剛按了哪個按鈕，或畫面顯示什麼提示。我可以幫你查對應的操作步驟。",
    reference: "",
    passages: [],
  };

  const format = (topic: typeof top) =>
    [...topic.steps.map((step, index) => `${index + 1}. ${step}`), topic.result].join("\n");
  return {
    answer: format(top),
    reference: `${top.page} › ${top.title}`,
    passages: matches.slice(0, 3).map(({topic}) => `${topic.page} › ${topic.title}\n${format(topic)}`),
  };
}
