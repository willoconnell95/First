const { TAX_CATEGORIES } = require('./categories');

/**
 * Rules-based document classifier for Australian tax documents.
 * Scores each category by counting keyword matches in the extracted text,
 * weighted by category weight. Returns the best match with confidence.
 */
function classifyDocument(text, filename = '') {
  if (!text || text.trim().length === 0) {
    return { category_slug: 'uncategorised', confidence: 0, scores: [] };
  }

  const normalised = (text + ' ' + filename).toLowerCase();
  const scores = [];

  for (const cat of TAX_CATEGORIES) {
    if (cat.slug === 'uncategorised') continue;

    let score = 0;
    let matchedKeywords = [];

    for (const keyword of cat.keywords) {
      // Count occurrences of each keyword
      const regex = new RegExp(escapeRegex(keyword), 'gi');
      const matches = normalised.match(regex);
      if (matches) {
        score += matches.length * cat.weight;
        matchedKeywords.push(keyword);
      }
    }

    if (score > 0) {
      scores.push({
        category_slug: cat.slug,
        category_name: cat.name,
        score,
        matched_keywords: matchedKeywords
      });
    }
  }

  // Sort by score descending
  scores.sort((a, b) => b.score - a.score);

  if (scores.length === 0) {
    return { category_slug: 'uncategorised', confidence: 0, scores: [] };
  }

  // Confidence = ratio of top score to sum of all scores, scaled to 0-1
  const totalScore = scores.reduce((sum, s) => sum + s.score, 0);
  const topScore = scores[0].score;
  const confidence = Math.min(topScore / Math.max(totalScore, 1), 1);

  // If confidence is very low (below 0.15), mark as uncategorised
  if (confidence < 0.15 || topScore < 2) {
    return { category_slug: 'uncategorised', confidence: 0, scores: scores.slice(0, 5) };
  }

  return {
    category_slug: scores[0].category_slug,
    confidence: Math.round(confidence * 100) / 100,
    scores: scores.slice(0, 5)
  };
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { classifyDocument };
