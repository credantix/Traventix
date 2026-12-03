import { services, moods, destinations } from './services.mjs';
import { createGatewayProvider, demoProvider } from './provider.mjs';
import { buildTripPlan } from './planner.mjs';

const $ = id => document.getElementById(id);
const money = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
const flightProvider = createGatewayProvider();
const state = {};
let active = 'flights';
let mood = moods[0];
let searchVersion = 0;
let searchController;
const tripKey = 'roamline.saved.v1';

async function tripRequest(path = '', method = 'GET', data) {
  const response = await fetch('/api/v1/trips' + path, {
    method, credentials:'same-origin',
    ...(data ? {headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)} : {})
  });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    const error = new Error(payload?.error?.message ?? 'Saved flights are temporarily unavailable.');
    error.status = response.status;
    throw error;
  }
  return payload;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, className, action) {
  const node = element('button',text,className);
  node.type = 'button';
  node.addEventListener('click',action);
  return node;
}

function day(offset = 0) {
  const value = new Date();
  value.setDate(value.getDate()+offset);
  const two = number => String(number).padStart(2,'0');
  return [value.getFullYear(),two(value.getMonth()+1),two(value.getDate())].join('-');
}

function clearResults() {
  searchVersion++;
  searchController?.abort();
  $('results').hidden = true;
  $('results').replaceChildren();
}

function selectService(key) {
  active = key;
  clearResults();
  renderForm();
}

function renderForm() {
  const config = services[active];
  const values = state[active] ??= {};
  for (const tab of $('services').children) tab.setAttribute('aria-pressed', String(tab.dataset.service === active));
  $('searchButton').textContent = config.action;
  const options = $('options');
  options.replaceChildren();
  if (config.modes) {
    values.mode ??= config.modes[0];
    for (const mode of config.modes) {
      const label = element('label');
      const radio = element('input');
      Object.assign(radio,{type:'radio',name:'mode',value:mode,checked:values.mode === mode});
      radio.addEventListener('change',() => {
        values.mode = mode;
        clearResults();
        if (config.extra) {
          renderForm();
          options.querySelector('input:checked').focus();
        }
      });
      label.append(radio,mode);
      options.append(label);
    }
  }
  const fields = [...config.fields];
  if (config.extra && values.mode === 'Round trip') fields.splice(3,0,config.extra);
  const fieldNodes = fields.map(field => {
    const label = element('label',null,'field');
    const control = element(field.choices ? 'select' : 'input');
    for (const choice of field.choices ?? []) control.append(new Option(choice,choice));
    if (!field.choices) control.type = field.type;
    Object.assign(control,{name:field.key,required:true});
    if (field.type === 'date') control.min = day();
    control.value = values[field.key] ?? field.value ?? (field.choices ? field.choices[0] : day(field.offset));
    if (field.type === 'text') control.maxLength = 90;
    control.addEventListener('input',() => {
      values[field.key] = control.value;
      for (const input of $('fields').querySelectorAll('input')) input.setCustomValidity('');
      clearResults();
    });
    label.append(element('span',field.label),control);
    return label;
  });
  $('fields').replaceChildren(...fieldNodes);
}

for (const [key, service] of Object.entries(services)) {
  const tab = button(service.label,'tab',() => selectService(key));
  const icon = element('span',service.icon);
  icon.setAttribute('aria-hidden','true');
  tab.prepend(icon);
  tab.dataset.service = key;
  $('services').append(tab);
}
renderForm();

function readTrips() {
  try {
    const trips = JSON.parse(localStorage.getItem(tripKey) ?? '[]');
    return Array.isArray(trips) ? trips : [];
  } catch {
    return [];
  }
}

function showDialog(title, ...content) {
  const heading = element('h2',title);
  heading.id = 'dialogHeading';
  $('dialogContent').replaceChildren(heading,...content);
  if (!$('dialog').open) $('dialog').showModal();
}

function routeLabel(query) {
  return [query.from,query.to].filter(Boolean).join(' to ');
}

function showOffer(offer, query, amountLabel) {
  const detail = element('p',routeLabel(query) + ' · ' + query.start +
    (query.end ? ' to ' + query.end : '') + ' · ' + offer.summary);
  const price = element('p',money.format(offer.amount) + ' ' + offer.unit + ' · Sample estimate');
  const status = element('p');
  status.setAttribute('role','status');
  const save = button('Save sample trip','primary',async () => {
    save.disabled = true;
    try {
      if (offer.quote) {
        try {
          await tripRequest('', 'POST', {quote:offer.quote});
          status.textContent = 'Saved to your Traventix account.';
          return;
        } catch (error) {
          if (error.status !== 401) {
            status.textContent = error.message;
            save.disabled = false;
            return;
          }
        }
      }
      const trips = readTrips();
      const id = JSON.stringify([offer.id,query]);
      if (!trips.some(trip => trip.id === id)) {
        trips.unshift({id,title:offer.title,route:routeLabel(query),start:query.start});
        localStorage.setItem(tripKey,JSON.stringify(trips));
      }
      status.textContent = 'Saved to My trips on this device.';
      save.disabled = true;
    } catch {
      save.disabled = false;
      status.textContent = 'Trip storage is unavailable on this device.';
    }
  });
  if (!offer.quote) {
    showDialog(offer.title,detail,price,save,status);
    return;
  }
  const expiry = element('p');
  const updateExpiry = () => {
    expiry.textContent = 'Sample quote expires at ' + new Date(offer.expiresAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) + '.';
  };
  const recheck = button('Recheck sample quote','outline',async () => {
    recheck.disabled = true;
    status.textContent = 'Checking the sample quote…';
    try {
      const result = await flightProvider.revalidate(offer.quote);
      Object.assign(offer,result.offer);
      amountLabel.textContent = money.format(offer.amount);
      price.textContent = money.format(offer.amount) + ' ' + offer.unit + ' · Sample estimate';
      updateExpiry();
      status.textContent = result.priceChanged ? 'Sample price updated.' : 'Sample quote refreshed.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      recheck.disabled = false;
    }
  });
  updateExpiry();
  showDialog(offer.title,detail,price,expiry,recheck,save,status);
}

$('trips').addEventListener('click',async () => {
  const account = element('section');
  account.setAttribute('aria-label','Account flights');
  const status = element('p','Loading account flights…');
  status.setAttribute('role','status');
  const device = element('section');
  device.setAttribute('aria-label','This device');
  const deviceTrips = readTrips();
  if (deviceTrips.length) {
    const list = element('ul');
    for (const trip of deviceTrips) list.append(element('li',trip.title + ' · ' + trip.route + ' · ' + trip.start));
    device.append(element('h3','This device'),list);
  }
  showDialog('My trips',account,status,device);
  try {
    const {trips} = await tripRequest();
    status.textContent = '';
    if (!trips.length) {
      status.textContent = 'No sample flights saved to your account yet.';
      return;
    }
    const list = element('ul');
    for (const trip of trips) {
      const summary = trip.title + ' · ' + trip.origin + ' to ' + trip.destination + ' · ' + trip.start;
      const row = element('li',summary + ' ');
      const remove = button('Remove','outline',async () => {
        remove.disabled = true;
        try {
          await tripRequest('/' + encodeURIComponent(trip.id),'DELETE');
          row.remove();
          status.textContent = list.childElementCount ? 'Sample flight removed.' : 'No sample flights saved to your account yet.';
          (list.querySelector('button') ?? $('dialog').querySelector('.close')).focus();
        } catch (error) {
          remove.disabled = false;
          status.textContent = error.message;
        }
      });
      remove.setAttribute('aria-label','Remove ' + summary);
      row.append(remove);
      list.append(row);
    }
    account.append(element('h3','Saved sample flights'),list);
  } catch (error) {
    status.textContent = error.status === 401 ? 'Account saving requires sign-in. You can still save to this device.' : error.message;
  }
});

$('search').addEventListener('submit',async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const query = Object.fromEntries([...new FormData(form)].map(([key,value]) => [key,value.trim()]));
  query.service = active;
  const empty = Object.keys(query).find(key => !query[key]);
  const invalid = empty || (query.from && query.from.toLowerCase() === query.to.toLowerCase() ? 'to' : '') ||
    (query.end && (query.end < query.start || (active === 'hotels' && query.end === query.start)) ? 'end' : '');
  if (invalid) {
    const control = form.elements.namedItem(invalid);
    control.setCustomValidity(empty ? 'Enter a value.' : invalid === 'to' ? 'Choose a different destination.' : 'Choose a valid later date.');
    control.reportValidity();
    control.setCustomValidity('');
    return;
  }
  searchController?.abort();
  searchController = new AbortController();
  const version = ++searchVersion;
  const results = $('results');
  results.hidden = false;
  results.replaceChildren(element('p','Searching sample offers…'));
  try {
    const provider = query.service === 'flights' ? flightProvider : demoProvider;
    const offers = await provider.search(query,{signal:searchController.signal});
    if (version !== searchVersion) return;
    const heading = element('h2',routeLabel(query));
    const note = element('p',offers.length ? services[query.service].label + ' · Sample availability and prices' : 'No sample offers match this search.');
    results.replaceChildren(heading,note);
    for (const offer of offers) {
      const row = element('article',null,'offer');
      const copy = element('div');
      copy.append(element('h3',offer.title),element('p',offer.summary));
      const side = element('div',null,'offer-side');
      const amountLabel = element('strong',money.format(offer.amount));
      side.append(amountLabel,element('small',offer.unit),button('View details','outline',() => showOffer(offer,query,amountLabel)));
      row.append(copy,side);
      results.append(row);
    }
  } catch {
    if (version !== searchVersion) return;
    results.replaceChildren(element('p','Search is temporarily unavailable. Try again.'));
  }
  results.scrollIntoView({block:'start'});
});

function setPlannerPrompt(value) {
  const prompt = $('plannerPrompt');
  prompt.value = value;
  prompt.removeAttribute('aria-invalid');
  $('plannerError').hidden = true;
  prompt.focus({preventScroll:true});
}

function openBooking(key, destination, travellers) {
  const values = state[key] ??= {};
  if (destination) values.to = destination;
  if (travellers >= 1 && travellers <= 6) values.people = String(travellers);
  selectService(key);
  $('booking').scrollIntoView({block:'start'});
  const fields = $('search').elements;
  const target = key === 'flights' ? fields.namedItem('from') : fields.namedItem('to');
  target.focus({preventScroll:true});
}

function renderPlan(plan) {
  const results = $('planResults');
  const title = element('h2',plan.destination);
  title.id = 'planHeading';
  title.tabIndex = -1;
  const overview = element('div');
  const facts = element('ul',null,'plan-facts');
  facts.append(element('li',plan.days + (plan.days === 1 ? ' day' : ' days')));
  if (plan.travellers) facts.append(element('li',plan.travellers + (plan.travellers === 1 ? ' traveller' : ' travellers')));
  if (plan.budget) facts.append(element('li',money.format(plan.budget) + ' budget'));
  overview.append(element('p','Your sample itinerary','plan-label'),title,facts,element('p',plan.summary,'plan-summary'));

  const toolbar = element('div',null,'plan-toolbar');
  const controls = element('div',null,'plan-controls');
  controls.append(
    button('Explore flights','primary',() => openBooking('flights',plan.bookingDestination,plan.travellers)),
    button('Explore stays','outline',() => openBooking('hotels',plan.bookingDestination,plan.travellers))
  );
  toolbar.append(overview,controls);

  const days = element('ol',null,'plan-days');
  plan.itinerary.forEach((day,index) => {
    const item = element('li',null,'plan-day');
    const description = element('div');
    description.append(element('h3',day.title),element('p',day.description));
    item.append(element('span','Day ' + (index + 1),'day-label'),description);
    days.append(item);
  });
  results.replaceChildren(toolbar,days);
  if (plan.suggestions.length) {
    const suggestions = element('ul',null,'plan-tips');
    for (const suggestion of plan.suggestions) suggestions.append(element('li',suggestion));
    results.append(suggestions);
  }
  results.hidden = false;
  title.focus({preventScroll:true});
  results.scrollIntoView({block:'start'});
}

$('plannerForm').addEventListener('submit',event => {
  event.preventDefault();
  const prompt = $('plannerPrompt');
  const error = $('plannerError');
  try {
    renderPlan(buildTripPlan(prompt.value));
    error.hidden = true;
    prompt.removeAttribute('aria-invalid');
  } catch (problem) {
    prompt.setAttribute('aria-invalid','true');
    error.hidden = false;
    error.textContent = problem.message;
    $('planResults').hidden = true;
    prompt.focus({preventScroll:true});
  }
});

$('plannerPrompt').addEventListener('input',event => {
  event.currentTarget.removeAttribute('aria-invalid');
  $('plannerError').hidden = true;
});

for (const example of document.querySelectorAll('button[data-prompt]')) {
  example.addEventListener('click',() => setPlannerPrompt(example.dataset.prompt));
}

$('mobileTrips').addEventListener('click',() => $('trips').click());

function renderDestinations() {
  for (const chip of $('moods').children) chip.setAttribute('aria-pressed',String(chip.textContent === mood));
  $('destinations').replaceChildren();
  for (const trip of destinations.filter(item => mood === moods[0] || item.mood === mood)) {
    const card = element('article',null,'card');
    const image = element('img');
    image.src = 'https://images.unsplash.com/photo-' + trip.photo + '?auto=format&fit=crop&w=760&q=82';
    image.alt = '';
    image.loading = 'lazy';
    const media = element('div',null,'card-media');
    media.append(image,element('p',trip.mood,'card-mood'));
    const body = element('div',null,'card-body');
    const actions = element('div',null,'card-actions');
    actions.append(
      button('Plan a trip','outline text-button',() => {
        $('planner').scrollIntoView({block:'start'});
        setPlannerPrompt('Plan a trip to ' + trip.place);
      }),
      button('Explore packages','outline',() => openBooking('holidays',trip.place))
    );
    body.append(element('h3',trip.place + ', ' + trip.region),element('p',trip.desc),actions);
    card.append(media,body);
    $('destinations').append(card);
  }
}
for (const value of moods) $('moods').append(button(value,'chip',() => {
  mood = value;
  renderDestinations();
}));
renderDestinations();
