import { createMission } from "./mission-runtime.js";

export function weeklyMissionKey(now = new Date()) {
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) throw new Error("Invalid planner date");
  date.setUTCHours(0, 0, 0, 0);
  const weekday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - weekday + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round((date.getTime() - firstThursday.getTime()) / 604800000);
  return "weekly-revenue:" + date.getUTCFullYear() + "-W" + String(week).padStart(2, "0");
}

/**
 * Seeds one low-risk, read-only revenue mission per ISO week.
 * It uses the existing mission/agent queue and the existing five-minute
 * scheduler; it does not send outreach, publish, spend money or create accounts.
 */
export async function seedWeeklyRevenueMission(env, now = new Date()) {
  if (!env?.DB) return { status: "database-unavailable" };
  const idempotencyKey = weeklyMissionKey(now);
  try {
    const existing = await env.DB.prepare("SELECT id, status FROM jarvis_missions WHERE idempotency_key = ?")
      .bind(idempotencyKey).first();
    if (existing) return { status: "already-seeded", missionId: existing.id };
    const result = await createMission(env, {
      title: "Inteligência comercial semanal — oportunidades de legendas",
      objective: "Encontrar, qualificar e auditar oportunidades públicas de pequenos negócios em Osasco, Carapicuíba e Barueri que possam se beneficiar de conteúdo escrito para Instagram. Produzir somente evidências e rascunhos internos para a oferta aprovada de cinco legendas por R$40, PIX antecipado e entrega em até 24 horas após briefing. Nenhuma mensagem será enviada.",
      idempotencyKey,
      priority: 20,
      steps: [
        {
          agentId: "market-intelligence",
          title: "Pesquisar negócios locais e evidências públicas",
          prompt: "Pesquise fontes públicas atuais para identificar até oito pequenos negócios de Osasco, Carapicuíba e Barueri com presença pública em Instagram ou site e sinais observáveis de oportunidade para legendas e conteúdo escrito. Registre nome comercial, segmento, cidade, URL pública e evidência específica. Não invente dados, não colete dados pessoais, não deduza contatos e não envie mensagens. Se não houver evidência suficiente, declare isso."
        },
        {
          agentId: "revenue-acquisition",
          title: "Qualificar oportunidades e preparar abordagens em rascunho",
          prompt: "Use exclusivamente as evidências da etapa anterior. Priorize até cinco negócios com necessidade plausível e sinais concretos. Para cada um, explique o motivo, confiança e próximo passo. Prepare um rascunho curto e individual de abordagem, sem enviar, usando somente a oferta aprovada: cinco legendas comerciais por R$40, PIX antecipado e entrega em até 24 horas após receber o briefing. Não prometa resultado de vendas, não invente contatos e não altere preço ou escopo."
        },
        {
          agentId: "quality-security",
          title: "Auditar evidências, privacidade e rascunhos",
          prompt: "Audite criticamente a lista e os rascunhos da etapa anterior. Confira se cada negócio tem URL pública e evidência específica, remova afirmações sem suporte, verifique se não foram incluídos dados pessoais ou contatos inferidos e confirme que preço, escopo e prazo permanecem exatamente dentro da oferta aprovada. Entregue somente itens aprovados para revisão do CEO; nenhum contato deve ser enviado."
        }
      ]
    });
    return { status: result.created ? "created" : "already-seeded", missionId: result.mission?.id || null, idempotencyKey };
  } catch (error) {
    console.error("JARVIS proactive planner failed:", String(error?.message || error).slice(0, 160));
    return { status: "error", idempotencyKey };
  }
}
