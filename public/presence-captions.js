/* Word-by-word captions for the single J.A.R.V.I.S. presence. */
(() => {
  const transcript = document.getElementById("voiceTranscript");
  if (!transcript) return;
  const animateLine = line => {
    const paragraph = line.querySelector("p");
    if (!paragraph || paragraph.dataset.wordMotion === "1") return;
    const source = paragraph.textContent || "";
    if (!source.trim()) return;
    paragraph.dataset.wordMotion = "1";
    paragraph.setAttribute("aria-label", source);
    const fragment = document.createDocumentFragment();
    const words = source.match(/\\S+\\s*/gu) || [source];
    words.forEach((word, index) => {
      const span = document.createElement("span");
      span.className = "jarvis-word";
      span.textContent = word;
      span.style.setProperty("--word-delay", Math.min(index * 28, 1100) + "ms");
      span.setAttribute("aria-hidden", "true");
      fragment.appendChild(span);
    });
    paragraph.replaceChildren(fragment);
  };
  const scan = () => transcript.querySelectorAll(".voice-line").forEach(animateLine);
  new MutationObserver(scan).observe(transcript, { childList: true, subtree: true, characterData: true });
  scan();
})();
