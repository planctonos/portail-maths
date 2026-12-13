(function () {
  const STORAGE_KEY = "portail_maths_student_code";

  // 1. Capture immédiate du code élève depuis l'URL (?code=2D-101)
  function initCode() {
    const params = new URLSearchParams(window.location.search);
    const codeUrl = params.get("code");
    if (codeUrl && codeUrl.trim() !== "") {
      const codePropre = codeUrl.trim().toUpperCase();
      localStorage.setItem(STORAGE_KEY, codePropre);
      return codePropre;
    }
    return localStorage.getItem(STORAGE_KEY) || "ANONYME";
  }

  const currentCode = initCode();

  // 2. Fonction d'envoi appelée à la fin d'un exercice
  async function envoyerScore(appId, score, durationSec = 0, details = {}) {
    const cfg = window.PORTAIL_CONFIG;
    if (!cfg || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      console.error("[MathTracker] Configuration manquante (shared/config.js).");
      return { ok: false, error: "Configuration manquante" };
    }

    // Sécurité : ramène le score entre 0 et 100 (entier)
    const scoreNormalise = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
    const duree = Math.max(0, Math.round(Number(durationSec) || 0));

    const payload = {
      student_code: currentCode,
      app_id: appId,
      score: scoreNormalise,
      duration_sec: duree,
      details: details
    };

    // Notification éventuelle au portail parent (si ouvert en iframe)
    if (window.parent !== window) {
      window.parent.postMessage({ v: 1, type: "MATH_RESULT", ...payload }, "*");
    }

    // Enregistrement dans Supabase
    try {
      const response = await fetch(`${cfg.SUPABASE_URL}/rest/v1/resultats`, {
        method: "POST",
        headers: {
          "apikey": cfg.SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${cfg.SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          "Prefer": "return=minimal"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error("[MathTracker] Erreur Supabase :", errText);
        return { ok: false, error: errText };
      }

      console.log("[MathTracker] Résultat enregistré :", payload);
      return { ok: true, payload };
    } catch (err) {
      console.error("[MathTracker] Erreur réseau :", err);
      return { ok: false, error: err.message };
    }
  }

  window.MathTracker = {
    getCode: () => currentCode,
    envoyerScore
  };
})();
