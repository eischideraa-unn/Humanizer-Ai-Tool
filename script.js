 const inputEl = document.getElementById("inputText");
  const outputEl = document.getElementById("outputText");
  const runBtn = document.getElementById("runBtn");
  const spin = document.getElementById("spin");
  const btnLabel = document.getElementById("btnLabel");
  const charCount = document.getElementById("charCount");
  const resultsArea = document.getElementById("resultsArea");
  const emptyState = document.getElementById("emptyState");

  inputEl.addEventListener("input", () => {
    const n = inputEl.value.length;
    charCount.textContent =
      n.toLocaleString() + " character" + (n === 1 ? "" : "s");
  });

  function setLoading(on) {
    runBtn.disabled = on;
    spin.classList.toggle("active", on);
    btnLabel.textContent = on ? "Working..." : "Humanize";
  }

  function copyText(id, btn) {
    const el = document.getElementById(id);
    navigator.clipboard.writeText(el.textContent || el.innerText).then(() => {
      btn.innerHTML = '<i class="ti ti-check" aria-hidden="true"></i> Copied';
      setTimeout(() => {
        btn.innerHTML = '<i class="ti ti-copy" aria-hidden="true"></i> Copy';
      }, 1800);
    });
  }

  function renderBlock(badgeClass, badgeLabel, title, contentHtml) {
    const id = "block-" + Math.random().toString(36).slice(2);
    const div = document.createElement("div");
    div.className = "hum-block";
    div.innerHTML = `
    <div class="hum-block-head">
      <span class="badge ${badgeClass}">${badgeLabel}</span>
      <span class="hum-block-title">${title}</span>
      <button class="hum-copy-btn" onclick="copyText('${id}', this)" aria-label="Copy this section">
        <i class="ti ti-copy" aria-hidden="true"></i> Copy
      </button>
    </div>
    <div class="hum-block-body" id="${id}">${contentHtml}</div>
  `;
    return div;
  }

  function parseResponse(text) {
    const sections = { draft: "", audit: [], final: "" };
    const draftMatch = text.match(
      /##?\s*draft\s*rewrite[:\s]*([\s\S]*?)(?=##?\s*(?:what makes|still[\- ]ai|audit|final)|$)/i,
    );
    const auditMatch = text.match(
      /##?\s*(?:what makes.*?ai generated.*?|still[\- ]ai.*?|audit.*?)[:\s]*([\s\S]*?)(?=##?\s*(?:final|now make|rewrite)|$)/i,
    );
    const finalMatch = text.match(
      /##?\s*(?:final rewrite|now make it.*?)[:\s]*([\s\S]*?)(?=##?\s*(?:changes|$)|$)/i,
    );

    if (draftMatch) sections.draft = draftMatch[1].trim();
    if (auditMatch) {
      const raw = auditMatch[1].trim();
      sections.audit = raw
        .split("\n")
        .filter((l) => l.trim())
        .map((l) => l.replace(/^[-*•]\s*/, "").trim());
    }
    if (finalMatch) sections.final = finalMatch[1].trim();
    return sections;
  }

  async function runHumanizer() {
    const input = inputEl.value.trim();
    if (!input) {
      inputEl.focus();
      return;
    }

    setLoading(true);
    resultsArea.innerHTML = "";

    const systemPrompt = `You are an expert writing editor. Your task is to humanize AI-generated text by removing AI writing patterns and making it sound genuinely human.

You follow the complete humanizer process:
1. Write a DRAFT REWRITE that removes AI patterns
2. Critically audit it with a brief list of remaining AI tells (titled "What makes this still AI-generated?")  
3. Write a FINAL REWRITE that addresses those tells

Key patterns to fix: significance inflation ("stands as a testament", "pivotal moment"), promotional language, rule-of-three lists, em dashes, filler phrases ("it's worth noting", "in conclusion"), AI vocabulary (utilize, leverage, delve, transformative, vibrant tapestry), passive voice overuse, sycophantic openers, formulaic bullet lists with emojis, and hollow upbeat conclusions.

Output ONLY these three sections in this exact format:

## Draft rewrite
[your draft here]

## What makes this still AI-generated?
- [tell 1]
- [tell 2]
- [tell 3]

## Final rewrite
[your polished final version here]

Be direct. Have opinions. Vary sentence length. Let some personality in. Cut anything that doesn't earn its place.`;

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: systemPrompt,
          messages: [
            { role: "user", content: `Humanize this text:\n\n${input}` },
          ],
        }),
      });

      const data = await response.json();
      const rawText = data.content?.map((b) => b.text || "").join("") || "";

      if (!rawText) throw new Error("Empty response");

      const sections = parseResponse(rawText);

      if (sections.draft) {
        resultsArea.appendChild(
          renderBlock(
            "badge-draft",
            "1",
            "Draft rewrite",
            sections.draft.replace(/</g, "&lt;"),
          ),
        );
      }

      if (sections.audit.length) {
        const listHtml =
          "<ul>" +
          sections.audit
            .map((t) => `<li>${t.replace(/</g, "&lt;")}</li>`)
            .join("") +
          "</ul>";
        resultsArea.appendChild(
          renderBlock(
            "badge-audit",
            "2",
            "Still sounds AI — here's why",
            listHtml,
          ),
        );
      }

      if (sections.final) {
        resultsArea.appendChild(
          renderBlock(
            "badge-final",
            "3",
            "Final rewrite",
            sections.final.replace(/</g, "&lt;"),
          ),
        );
        outputEl.value = sections.final;
      } else {
        outputEl.value = sections.draft || rawText;
      }

      if (!sections.draft && !sections.final) {
        resultsArea.innerHTML = "";
        resultsArea.appendChild(
          renderBlock(
            "badge-final",
            "✓",
            "Result",
            rawText.replace(/</g, "&lt;"),
          ),
        );
        outputEl.value = rawText;
      }
    } catch (err) {
      resultsArea.innerHTML = "";
      const errDiv = document.createElement("div");
      errDiv.style.cssText =
        "padding:1rem; color:var(--color-text-danger); font-size:14px; border: 0.5px solid var(--color-border-tertiary); border-radius:var(--border-radius-lg);";
      errDiv.textContent = "Something went wrong. Try again in a moment.";
      resultsArea.appendChild(errDiv);
    } finally {
      setLoading(false);
    }
  }

  inputEl.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") runHumanizer();
  });