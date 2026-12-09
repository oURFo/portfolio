function doPost(event) {
  const visitorId = event.postData && event.postData.contents;
  if (visitorId !== 'pageview' && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(visitorId)) {
    return respond({ error: 'invalid_visitor' });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return respond({ error: 'temporarily_unavailable' });
  try {
    const visits = PropertiesService.getScriptProperties();
    const keys = visits.getKeys();
    const count = keys.filter(key => key.startsWith('visitor:')).length;
    const key = 'visitor:' + visitorId;
    const isNewVisitor = visitorId !== 'pageview' && !keys.includes(key);
    const pageviews = Number(visits.getProperty('pageviews') || 0) + 1;
    const changes = { pageviews: String(pageviews) };
    if (isNewVisitor) changes[key] = '1';
    visits.setProperties(changes);
    return respond({ count: count + Number(isNewVisitor), pageviews });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  const visits = PropertiesService.getScriptProperties();
  const data = visits.getProperties();
  return respond({
    count: Object.keys(data).filter(key => key.startsWith('visitor:')).length,
    pageviews: Number(data.pageviews || 0)
  });
}

function respond(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
