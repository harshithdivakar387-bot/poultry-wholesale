// Resolves a range query into a { start, end } date window.
// range: 'today' | 'week' | 'month' | 'custom'
// For 'custom', from/to are 'YYYY-MM-DD' strings.
function resolveRange(range, from, to) {
  const now = new Date();

  if (range === 'custom' && from && to) {
    const start = new Date(from);
    start.setHours(0, 0, 0, 0);
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    return { start, end, label: 'custom' };
  }

  if (range === 'week') {
    const start = new Date(now);
    const day = start.getDay(); // 0 = Sunday
    const diffToMonday = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diffToMonday);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end, label: 'week' };
  }

  if (range === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end, label: 'month' };
  }

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return { start, end, label: 'today' };
}

module.exports = { resolveRange };
