const hoursAgo = (hours) => new Date(Date.now() - hours * 3600_000);

export async function seedDemo(db) {
  const jobs = [
    ['cnc', ['CNC Machine Operator', 'सीएनसी मशीन ऑपरेटर'], 'sector-1', 'full-time', 2, 18000, 24000, ['CNC', 'Fanuc', 'Machine setup'], 2, true, ['Set up and operate Fanuc CNC lathes, check dimensions, and record shift output. Day shift with a weekly day off.', 'फैनुक सीएनसी लेथ सेट करें, माप की जाँच करें और शिफ्ट का उत्पादन दर्ज करें। दिन की शिफ्ट और साप्ताहिक छुट्टी।']],
    ['welding', ['MIG Welder', 'एमआईजी वेल्डर'], 'sector-3', 'daily-shift', 1, 750, 950, ['MIG', 'Fabrication'], 5, false, ['Read basic shop drawings and weld mild steel frames. Bring your welding experience details for a practical assessment.', 'वर्कशॉप की ड्रॉइंग पढ़ें और माइल्ड स्टील फ्रेम की वेल्डिंग करें। व्यावहारिक जाँच के लिए अपने अनुभव की जानकारी लाएँ।']],
    ['fitter', ['ITI Fitter', 'आईटीआई फिटर'], 'sector-2', 'contract', 1, 15500, 19000, ['Fitting', 'Assembly'], 24, false, ['Assemble fixtures and help maintain production equipment on a rotating shift.', 'बदलती शिफ्ट में फिक्स्चर असेंबल करें और उत्पादन मशीनों के रखरखाव में मदद करें।']],
    ['lathe', ['Manual Lathe Operator', 'मैनुअल लेथ ऑपरेटर'], 'sagore', 'full-time', 2, 17000, 22000, ['Lathe', 'Turning'], 30, false, ['Turn shafts and bushes from drawings and inspect finished parts with gauges.', 'ड्रॉइंग के मुताबिक शाफ्ट और बुश बनाएँ और गेज से तैयार हिस्सों की जाँच करें।']],
    ['electrical', ['Industrial Electrician', 'औद्योगिक इलेक्ट्रीशियन'], 'sector-2', 'contract', 3, 22000, 27000, ['Motors', 'Panel wiring'], 50, false, ['Support electrical maintenance on motors, panels, and production lines.', 'मोटर, पैनल और उत्पादन लाइन के बिजली रखरखाव में मदद करें।']],
    ['helper', ['Workshop Helper', 'वर्कशॉप हेल्पर'], 'sector-1', 'daily-shift', 0, 500, 650, ['Material handling'], 54, false, ['Organise tools and support operators with material movement and workstation cleanup.', 'औज़ार व्यवस्थित करें और सामान ले जाने तथा काम की जगह साफ करने में मदद करें।']],
  ];
  await db.collection('jobs').bulkWrite(jobs.map(([trade, title, area, type, experience, payMin, payMax, skills, hours, urgent, description], index) => ({
    updateOne: { filter: { _id: `demo-job-${index + 1}` }, update: { $setOnInsert: { trade, title, company: `Example Workshop ${index + 1}`, area, type, experience, payMin, payMax, skills, postedAt: hoursAgo(hours), urgent, description, demo: true, open: true } }, upsert: true },
  })));

  const workers = [
    ['cnc', 'sector-1', 5, ['Fanuc', 'CNC turning', 'Machine setup']],
    ['welding', 'sector-3', 7, ['MIG', 'TIG', 'Fabrication']],
    ['quality', 'sector-2', 4, ['Vernier', 'Micrometer', 'Quality checks']],
    ['fitter', 'sagore', 3, ['Fitting', 'Hydraulics', 'Maintenance']],
    ['electrical', 'sector-2', 6, ['Industrial wiring', 'Motors', 'Troubleshooting']],
    ['lathe', 'rau', 8, ['Manual lathe', 'Turning', 'Gauges']],
    ['assembly', 'sector-1', 2, ['Assembly', 'Material handling']],
    ['cnc', 'sector-3', 3, ['CNC milling', 'Siemens', 'Inspection']],
  ];
  await db.collection('users').bulkWrite(workers.map(([trade, area, experience, skills], index) => ({
    updateOne: { filter: { _id: `demo-worker-${index + 1}` }, update: { $setOnInsert: { name: `Example Worker ${index + 1}`, trade, area, experience, skills, available: true, role: 'worker', demo: true, joinedAt: hoursAgo(72) } }, upsert: true },
  })));
}
