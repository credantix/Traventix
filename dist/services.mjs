const text = (key, label, value) => ({key, label, value, type: 'text'});
const date = (key, label, offset) => ({key, label, offset, type: 'date'});
const select = (key, label, choices) => ({key, label, choices});
const people = (label = 'Travellers') => select('people', label, ['1', '2', '3', '4', '5', '6']);
const route = [text('from', 'From', 'Delhi'), text('to', 'To', 'Goa')];

export const services = {
  flights: {label:'Flights', icon:'✈', action:'Search flights', modes:['One-way','Round trip'], fields:[...route, date('start','Departure',7), people(), select('cabin','Class',['Economy','Premium economy','Business','First'])], extra:date('end','Return',14)},
  hotels: {label:'Hotels', icon:'▤', action:'Search hotels', fields:[text('to','City or property','Goa'),date('start','Check-in',7),date('end','Check-out',10),people('Guests'),select('rooms','Rooms',['1','2','3','4'])]},
  buses: {label:'Buses', icon:'▣', action:'Search buses', fields:[text('from','From','Delhi'),text('to','To','Jaipur'),date('start','Travel date',7),people('Passengers')]},
  cabs: {label:'Cabs', icon:'◆', action:'Search cabs', modes:['Outstation','Airport transfer'], fields:[text('from','Pick-up','Delhi'),text('to','Drop-off','Agra'),date('start','Pick-up date',7),{key:'time',label:'Pick-up time',type:'time',value:'10:00'},people('Passengers')]},
  visa: {label:'Visa', icon:'▧', action:'Explore visa services', fields:[text('passport','Passport country','India'),text('to','Destination','United Arab Emirates'),select('purpose','Purpose',['Tourism','Business','Transit']),date('start','Travel date',21)]},
  holidays: {label:'Holidays', icon:'☼', action:'Search packages', fields:[text('from','Departing from','Delhi'),text('to','Destination','Bali'),date('start','Starting date',21),select('nights','Duration',['3 nights','5 nights','7 nights','10 nights']),people()]}
};

export const moods = ['All trips','Beach breaks','Culture & heritage','Mountain escapes'];
export const destinations = [
  {place:'Goa', region:'India', mood:'Beach breaks', desc:'Slow mornings, palm-lined beaches and Portuguese quarters.', photo:'1507525428034-b723cf961d3e'},
  {place:'Jaipur', region:'India', mood:'Culture & heritage', desc:'Palace courtyards, lively bazaars and the colours of Rajasthan.', photo:'1477587458883-47145ed94245'},
  {place:'Dolomites', region:'Italy', mood:'Mountain escapes', desc:'Alpine trails and quiet, turquoise lakes.', photo:'1536323760109-ca8c07450053'}
];
