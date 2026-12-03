const destinations = {
  Goa: [
    ['Beach and a slow start', 'Choose one stretch of coast, make time for a swim if conditions allow, and leave the evening open.'],
    ['Panaji and heritage', 'Explore the lanes of Fontainhas and plan a separate stop in Old Goa if you want a longer outing.'],
    ['Local food and a market', 'Set aside time for a market browse and a leisurely Goan meal. Keep travel between stops short.']
  ],
  Jaipur: [
    ['The old city', 'Explore the area around Hawa Mahal and the bazaars, with a long lunch break between stops.'],
    ['Amber and its surroundings', 'Make Amber Fort the main outing and allow extra time for the journey and an unhurried visit.'],
    ['Crafts and local food', 'Choose a textile or craft stop, then make room for a Rajasthani meal and a free evening.']
  ],
  Dubai: [
    ['Old Dubai and the creek', 'Spend time around Al Fahidi and Dubai Creek. Choose a short route with plenty of breaks.'],
    ['Downtown at your own pace', 'Pick one main attraction around Downtown Dubai and leave time to eat or cool off indoors.'],
    ['Coast and an open afternoon', 'Plan a walk around the waterfront or a beach visit, then leave the rest of the day flexible.']
  ],
  Bali: [
    ['Ubud at an easy pace', 'Choose one walk or cultural stop near Ubud and group meals and cafés in the same area.'],
    ['A coastal outing', 'Pick a coastal area that suits your base. Allow a flexible window for road travel.'],
    ['A slower local day', 'Choose a market, gallery or craft visit and build the day around one neighbourhood.']
  ],
  Singapore: [
    ['Marina Bay outdoors', 'Plan a waterfront walk and choose one visit around Gardens by the Bay. Keep an indoor alternative.'],
    ['Food and neighbourhoods', 'Choose one or two areas such as Chinatown or Little India and pause for a hawker-centre meal.'],
    ['A park or museum day', 'Choose a park or museum based on the weather, then leave the evening open.']
  ],
  Kerala: [
    ['A walk in Fort Kochi', 'If you are based near Kochi, spend time around Fort Kochi. For another base, choose an equivalent local heritage outing.'],
    ['Water or hills', 'Choose a backwater or hill outing that is practical from your base. Give the journey its own time block.'],
    ['Food and a quiet afternoon', 'Plan one Kerala meal and a nearby walk or market visit. Leave the afternoon open.']
  ],
  Dolomites: [
    ['A gentle alpine outing', 'Choose a short route near your chosen base. Check trail and weather conditions before leaving.'],
    ['A village and a viewpoint', 'Pick a village stop and one viewpoint reachable from the same area. Keep an indoor option ready.'],
    ['A flexible outdoor day', 'Choose a walk that fits the group and conditions. Leave enough time to return before dark.']
  ]
};

const interestPatterns = [
  {match:/\b(?:beach|coast(?:al)?|seaside|surf(?:ing)?)\b/i, label:'coast', destination:'Goa'},
  {match:/\b(?:heritage|historic(?:al)?|history|culture|cultural|forts?|architecture)\b/i, label:'culture', destination:'Jaipur'},
  {match:/\b(?:hike|hiking|trek(?:king)?|mountains?|alpine|nature|outdoors)\b/i, label:'outdoors', destination:'Dolomites'},
  {match:/\b(?:food|foodie|cuisine|restaurants?|caf[eé]s?)\b/i, label:'food', destination:'Singapore'},
  {match:/\b(?:family|families|kids|children|toddlers?)\b/i, label:'family time', destination:null},
  {match:/\b(?:relax(?:ing|ed|ation)?|slow|wellness|quiet)\b/i, label:'a slower pace', destination:null}
];

const interestIdeas = {
  coast:['Time by the water','Pick an accessible waterfront or stretch of coast, if available, and check local conditions before a swim.'],
  culture:['A culture day','Choose a museum, historic area or guided walk. Verify opening times for your dates.'],
  outdoors:['Time outdoors','Choose one route within the group’s comfort level and plan an indoor alternative.'],
  food:['Explore through food','Allow time for a market or meal in one neighbourhood. Check dietary options before choosing a venue.'],
  'family time':['A flexible family outing','Pick one main activity, plan a meal and rest break nearby, and keep an easy way to return to your stay.'],
  'a slower pace':['Slow down','Keep the morning open and plan just one short outing close to where you are staying.']
};

const numbers = {
  a:1, an:1, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9,
  ten:10, eleven:11, twelve:12, thirteen:13, fourteen:14,
  fifteen:15, sixteen:16, seventeen:17, eighteen:18, nineteen:19, twenty:20
};
const quantity = '(\\d+|' + Object.keys(numbers).join('|') + ')';
const monthNames = 'january february march april may june july august september october november december'.split(' ');
const monthPattern = monthNames.flatMap(month => [month,month.slice(0,3)]).join('|');

function readNumber(value) {
  return numbers[value.toLowerCase()] ?? Number(value);
}

function dayStamp(year, month, day) {
  const date = new Date(Date.UTC(year,month,day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) {
    throw Error('Those dates do not form a valid range. Try dates such as 2027-02-21 to 2027-02-24.');
  }
  return date.getTime();
}

function duration(prompt) {
  const iso = prompt.match(/\b(20\d\d)-(\d\d)-(\d\d)\s*(?:to|through|until|–|—|→|-(?=\s*20))\s*(20\d\d)-(\d\d)-(\d\d)\b/i);
  if (iso) {
    const [, startYear,startMonth,startDay,endYear,endMonth,endDay] = iso.map(Number);
    return (dayStamp(endYear,endMonth-1,endDay) - dayStamp(startYear,startMonth-1,startDay)) / 86_400_000 + 1;
  }
  const calendar = prompt.match(new RegExp('\\b(\\d{1,2})(?:\\s+(' + monthPattern + '))?\\s*(?:to|through|until|[-–—])\\s*(\\d{1,2})\\s+(' + monthPattern + ')(?:\\s+(20\\d\\d))?\\b','i'));
  if (calendar) {
    const monthIndex = month => monthNames.findIndex(name => name.startsWith(month.toLowerCase()));
    const endMonth = monthIndex(calendar[4]);
    const startMonth = calendar[2] ? monthIndex(calendar[2]) : endMonth;
    const endYear = Number(calendar[5] ?? 2000);
    const startYear = startMonth === 11 && endMonth === 0 ? endYear - 1 : endYear;
    return (dayStamp(endYear,endMonth,Number(calendar[3])) - dayStamp(startYear,startMonth,Number(calendar[1]))) / 86_400_000 + 1;
  }
  const count = prompt.match(new RegExp('\\b' + quantity + '\\s*[-–—]?\\s*(days?|nights?|weeks?)\\b','i'));
  if (count) {
    const total = readNumber(count[1]);
    const unit = count[2].toLowerCase();
    if (total === 0) return 0;
    if (unit.startsWith('week')) return total * 7;
    return total + (unit.startsWith('night') ? 1 : 0);
  }
  if (/\blong\s+weekend\b/i.test(prompt)) return 3;
  if (/\bweekend\b/i.test(prompt)) return 2;
  if (/\bday\s+trip\b/i.test(prompt)) return 1;
  return null;
}

function groupSize(prompt) {
  const describedGroup = new RegExp('\\b' + quantity + '\\s*([-–—]?\\s*(?:adults?|children|child|kids?|infants?|bab(?:y|ies)|teens?|seniors?))\\b','gi');
  const counts = [...prompt.matchAll(describedGroup)];
  if (counts.length) return counts.reduce((total, count) => total + readNumber(count[1]), 0);
  const group = prompt.match(new RegExp('\\b' + quantity + '\\s*[-–—]?\\s*(?:people|persons?|travell?ers?|guests?|pax)\\b','i'));
  if (group) return readNumber(group[1]);
  const party = prompt.match(new RegExp('\\b(?:for|group of|family of|party of)\\s+' + quantity + '\\b(?!\\s*[-–—]?\\s*(?:days?|nights?|weeks?|months?|hours?|stops?|flights?))','i'));
  if (party) return readNumber(party[1]);
  if (/\b(?:solo|by myself|for me alone)\b/i.test(prompt)) return 1;
  if (/\b(?:two of us|couple|my partner and I)\b/i.test(prompt)) return 2;
  return null;
}

function budgetCeiling(prompt) {
  const amount = '([\\d][\\d,]*(?:\\.\\d+)?)\\s*(lakhs?|lacs?|lakh|crores?|cr\\b|thousands?|k\\b|l\\b)?';
  const match = prompt.match(new RegExp('(?:₹|\\bINR\\b|\\bRs\\.?\\s*)\\s*' + amount,'i'))
    ?? prompt.match(new RegExp('\\b' + amount + '\\s*(?:INR\\b|rupees?\\b)','i'))
    ?? prompt.match(new RegExp('\\b(?:under|within|up to|budget(?:\\s+of|\\s+is|\\s*:)?)[\\s:]+'
      + '([\\d][\\d,]*(?:\\.\\d+)?)\\s*(lakhs?|lacs?|crores?|cr\\b|thousands?|k\\b|l\\b)(?![a-z])','i'));
  if (!match) return null;
  const unit = match[2]?.toLowerCase();
  const factor = !unit ? 1 : unit.startsWith('cr') ? 10_000_000 : /^(?:la|l$)/.test(unit) ? 100_000 : 1000;
  const total = Math.round(Number(match[1].replaceAll(',','')) * factor);
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

function pickDestination(prompt, interests) {
  const mentioned = Object.keys(destinations).flatMap(place => {
    const match = new RegExp('\\b' + place + '\\b','i').exec(prompt);
    if (!match) return [];
    const origin = /\b(?:from|depart(?:ing|ure)? from)\s*$/i.test(prompt.slice(0,match.index));
    return origin ? [] : [place];
  });
  const explicit = /\b(?:to|in|around|visit(?:ing)?)\s+([\p{L}][\p{L}\p{M}'’ .&-]{0,65})(?=\s*[,\d₹]|$)/giu;
  for (const {1: raw} of prompt.matchAll(explicit)) {
    const name = raw.split(/\s+(?:for|from|under|within|with|in|on|by|over|and|during|leaving|next|this)\b/i)[0].trim().replace(/\.$/,'');
    const generic = /^(?:the|my|our|some|about|a|an|go|find|plan|help|explore|travel|see|less|more|visit|look|stay|relax|anywhere|somewhere|summer|winter)(?:\s|$)/i.test(name);
    if (!name || generic || new RegExp('^(?:' + monthPattern + ')$','i').test(name)) continue;
    const known = mentioned.find(place => new RegExp('\\b' + place + '\\b','i').test(name));
    if (known) return known;
    return name === name.toLowerCase() ? name.replace(/(^|\s)\p{L}/gu,letter => letter.toUpperCase()) : name;
  }
  return mentioned[0] ?? interests.find(interest => interest.destination)?.destination ?? null;
}

function buildItinerary(destination, days, interests) {
  const local = destinations[destination] ?? [];
  const themes = interests.map(interest => interestIdeas[interest.label]);
  const ideas = [...local,...themes,
    ['Explore near your stay','Choose one neighbourhood and a main activity within easy reach. Leave room for a long meal or an unplanned stop.'],
    ['A day beyond your base','Pick one feasible day trip and allow a generous round-trip travel window. Check the route and return options first.'],
    ['A practical rest day','Keep one part of the day free and revisit an area you liked. Set aside time for any errands before moving on.']
  ];
  const arrival = ['Arrive and settle in','Allow time for your transfer and check-in. Pick one short walk and a meal near your stay.'];
  const departure = ['A flexible finish','Keep time for checkout and luggage. Add a nearby stop only if your departure schedule allows it.'];
  const style = interests.find(interest => interest.label === 'family time') ? ' Plan a rest break between stops.' : '';
  if (days === 1) return [{title:ideas[0][0], description:ideas[0][1]+style}];
  const schedule = [arrival];
  for (let index = 0; schedule.length < days - 1; index++) {
    schedule.push(ideas[index] ?? ['Choose one more outing','Use this day for an activity you have confirmed, a return visit or an extra break depending on the group’s energy.']);
  }
  schedule.push(days === 2 ? ideas[0] : departure);
  return schedule.map(([title,description],index) => ({title,description:description+(index > 0 && index < days - 1 ? style : '')}));
}

export function buildTripPlan(input) {
  if (typeof input !== 'string' || !input.trim()) {
    throw Error('Describe a destination, a trip length or something you would like to do.');
  }
  const prompt = input.normalize('NFKC').replace(/\s+/g,' ').trim();
  if (prompt.length > 600) throw Error('Keep your trip brief to 600 characters or fewer.');
  const interests = interestPatterns.filter(interest => interest.match.test(prompt));
  const explicitDays = duration(prompt);
  const travellers = groupSize(prompt);
  const budget = budgetCeiling(prompt);
  const destination = pickDestination(prompt,interests);
  if (!destination && explicitDays === null && travellers === null && budget === null && !interests.length) {
    throw Error('Add a destination or an idea such as a beach weekend, a family trip, or a five-day food getaway.');
  }
  if (explicitDays !== null && (explicitDays < 1 || explicitDays > 14)) {
    throw Error('Choose a valid trip length between 1 and 14 days for this preview.');
  }
  if (travellers !== null && (travellers < 1 || travellers > 30)) {
    throw Error('Enter a group size between 1 and 30 travellers for this preview.');
  }
  const days = explicitDays ?? 3;
  const interestText = interests.map(interest => interest.label);
  const focus = interestText.length ? ' Focus on ' + new Intl.ListFormat('en',{type:'conjunction'}).format(interestText) + '.' : '';
  return {
    destination:destination ?? 'Destination open',
    bookingDestination:destination,
    days,
    travellers,
    budget,
    summary:destination
      ? 'Start with one base in ' + destination + ', group nearby stops and leave space between activities.' + focus
      : 'Choose a base that fits your interests, then use this flexible outline to compare options.' + focus,
    itinerary:buildItinerary(destination,days,interests),
    suggestions:[
      ...(explicitDays === null ? ['Adjust the length to match your travel dates.'] : []),
      ...(!destination ? ['Add a destination to give your trip a more specific outline.'] : []),
      ...(budget !== null ? ['Compare flights, stays and local costs against your stated budget.'] : [])
    ]
  };
}
