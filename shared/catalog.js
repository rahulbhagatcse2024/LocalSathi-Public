export const areas = {
  'sector-1': ['Sector 1, Pithampur', 'सेक्टर 1, पीथमपुर'],
  'sector-2': ['Sector 2, Pithampur', 'सेक्टर 2, पीथमपुर'],
  'sector-3': ['Sector 3, Pithampur', 'सेक्टर 3, पीथमपुर'],
  sagore: ['Sagore, Pithampur', 'सागौर, पीथमपुर'],
  rau: ['Rau', 'राऊ'],
  mahu: ['Mhow', 'महू'],
};

export const trades = {
  cnc: ['CNC Operator', 'सीएनसी ऑपरेटर'],
  welding: ['Welder', 'वेल्डर'],
  fitter: ['ITI Fitter', 'आईटीआई फिटर'],
  lathe: ['Lathe Operator', 'लेथ ऑपरेटर'],
  electrical: ['Electrician', 'इलेक्ट्रीशियन'],
  assembly: ['Assembly Worker', 'असेंबली कर्मी'],
  helper: ['Workshop Helper', 'वर्कशॉप हेल्पर'],
  quality: ['Quality Inspector', 'गुणवत्ता निरीक्षक'],
  other: ['Other trade', 'अन्य काम'],
};

export const jobTypes = {
  'full-time': ['Full-time', 'पूर्णकालिक'],
  contract: ['Contract', 'ठेका'],
  'daily-shift': ['Daily shift', 'दैनिक शिफ्ट'],
};

export const statuses = {
  invited: ['Invited', 'आमंत्रित'],
  submitted: ['Applied', 'आवेदन किया'],
  shortlisted: ['Shortlisted', 'चयन सूची में'],
  hired: ['Hired', 'नियुक्त'],
  completed: ['Completed', 'काम पूरा'],
  declined: ['Declined', 'अस्वीकृत'],
  withdrawn: ['Withdrawn', 'वापस लिया'],
};

export function localize(value, lang) {
  return Array.isArray(value) ? value[lang === 'hi' ? 1 : 0] || value[0] : value;
}
