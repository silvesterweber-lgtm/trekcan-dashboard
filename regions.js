// Region maps for the Slots tab and sponsor form.
// Canada: 54 regions; United States: 233 regions with size tiers
// (source: the dashboard region sketches, 2026-12-15).
const CA_REGIONS = [
 {
  "province": "British Columbia",
  "regions": [
   "BC — Lower Mainland / Fraser Valley",
   "BC — Vancouver Island",
   "BC — Okanagan / Thompson",
   "BC — Kootenays",
   "BC — Cariboo / Central Interior",
   "BC — Northeast / Peace",
   "BC — Northwest"
  ]
 },
 {
  "province": "Alberta",
  "regions": [
   "AB — Calgary / Bow Valley",
   "AB — Edmonton / Capital",
   "AB — Central Alberta",
   "AB — Southern Alberta",
   "AB — Northwest / Peace",
   "AB — Northeast / Wood Buffalo–Lakeland"
  ]
 },
 {
  "province": "Saskatchewan",
  "regions": [
   "SK — Saskatoon / Central",
   "SK — Regina / South-Central",
   "SK — Southeast",
   "SK — Southwest",
   "SK — North"
  ]
 },
 {
  "province": "Manitoba",
  "regions": [
   "MB — Winnipeg Metro",
   "MB — Western Manitoba",
   "MB — Southern / Eastern",
   "MB — North / Interlake"
  ]
 },
 {
  "province": "Ontario",
  "regions": [
   "ON — Toronto Core",
   "ON — West GTA",
   "ON — North GTA",
   "ON — East GTA / Durham",
   "ON — Hamilton–Niagara",
   "ON — Kitchener–Waterloo / Guelph",
   "ON — London / Southwest",
   "ON — Windsor–Essex",
   "ON — Ottawa / Ottawa Valley",
   "ON — Kingston–Quinte / Eastern",
   "ON — Central / Simcoe–Muskoka",
   "ON — Northeastern",
   "ON — Northwestern"
  ]
 },
 {
  "province": "Quebec",
  "regions": [
   "QC — Montreal Core",
   "QC — West Island / Vaudreuil",
   "QC — Laval / North Shore",
   "QC — South Shore",
   "QC — Quebec City",
   "QC — Eastern Townships",
   "QC — Mauricie",
   "QC — Outaouais",
   "QC — Saguenay–Lac-Saint-Jean",
   "QC — Bas-Saint-Laurent / Gaspésie",
   "QC — Abitibi / North"
  ]
 },
 {
  "province": "New Brunswick",
  "regions": [
   "NB — Moncton / Southeast",
   "NB — Saint John",
   "NB — Fredericton / Capital",
   "NB — North"
  ]
 },
 {
  "province": "Newfoundland and Labrador",
  "regions": [
   "NL — St. John's / Avalon",
   "NL — Central",
   "NL — Western",
   "NL — Labrador"
  ]
 }
];
const ALL_CA_REGIONS = CA_REGIONS.flatMap(g => g.regions);
const US_REGIONS = [
 {
  "state": "Alabama",
  "regions": [
   {
    "name": "Birmingham",
    "tier": "Mid"
   },
   {
    "name": "Huntsville / North Alabama",
    "tier": "Mid"
   },
   {
    "name": "Montgomery / Central",
    "tier": "Small"
   },
   {
    "name": "Mobile / Gulf Coast",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "Alaska",
  "regions": [
   {
    "name": "Anchorage",
    "tier": "Mid"
   },
   {
    "name": "Fairbanks / Interior and rest of state",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Arizona",
  "regions": [
   {
    "name": "Phoenix Core",
    "tier": "Major"
   },
   {
    "name": "East Valley (Mesa, Chandler, Gilbert, Tempe)",
    "tier": "Major"
   },
   {
    "name": "West Valley (Glendale, Peoria, Surprise)",
    "tier": "Mid"
   },
   {
    "name": "Tucson",
    "tier": "Mid"
   },
   {
    "name": "Northern Arizona (Flagstaff, Prescott, Kingman)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Arkansas",
  "regions": [
   {
    "name": "Little Rock / Central",
    "tier": "Mid"
   },
   {
    "name": "Northwest Arkansas (Fayetteville, Bentonville, Rogers)",
    "tier": "Mid"
   },
   {
    "name": "Fort Smith / Eastern Arkansas",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "California",
  "regions": [
   {
    "name": "Los Angeles Core (downtown, Hollywood, Inglewood)",
    "tier": "Major"
   },
   {
    "name": "San Fernando Valley / Glendale / Pasadena",
    "tier": "Major"
   },
   {
    "name": "Long Beach / South Bay",
    "tier": "Major"
   },
   {
    "name": "Inland Empire (Riverside, San Bernardino, Ontario)",
    "tier": "Major"
   },
   {
    "name": "Orange County (Anaheim, Santa Ana, Irvine)",
    "tier": "Major"
   },
   {
    "name": "San Diego",
    "tier": "Major"
   },
   {
    "name": "San Francisco / Oakland / East Bay",
    "tier": "Major"
   },
   {
    "name": "San Jose / Silicon Valley",
    "tier": "Major"
   },
   {
    "name": "Sacramento",
    "tier": "Major"
   },
   {
    "name": "Fresno / Central Valley South",
    "tier": "Mid"
   },
   {
    "name": "Bakersfield / Kern County",
    "tier": "Mid"
   },
   {
    "name": "Stockton / Modesto",
    "tier": "Mid"
   },
   {
    "name": "Central Coast (San Luis Obispo, Santa Barbara, Salinas)",
    "tier": "Mid"
   },
   {
    "name": "North State / North Coast (Redding, Chico, Eureka)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Colorado",
  "regions": [
   {
    "name": "Denver Core",
    "tier": "Major"
   },
   {
    "name": "Denver Suburbs (Aurora, Centennial, Boulder)",
    "tier": "Mid"
   },
   {
    "name": "Colorado Springs",
    "tier": "Mid"
   },
   {
    "name": "Northern Colorado (Fort Collins, Greeley, Loveland)",
    "tier": "Mid"
   },
   {
    "name": "Western Slope (Grand Junction, Durango)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Connecticut",
  "regions": [
   {
    "name": "Hartford",
    "tier": "Mid"
   },
   {
    "name": "New Haven",
    "tier": "Mid"
   },
   {
    "name": "Fairfield County (Stamford, Bridgeport, Danbury)",
    "tier": "Major"
   }
  ]
 },
 {
  "state": "Delaware",
  "regions": [
   {
    "name": "Delaware (Wilmington, Dover, beach towns)",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "District of Columbia",
  "regions": [
   {
    "name": "Washington DC Core",
    "tier": "Major"
   }
  ]
 },
 {
  "state": "Florida",
  "regions": [
   {
    "name": "Miami-Dade",
    "tier": "Major"
   },
   {
    "name": "Broward (Fort Lauderdale)",
    "tier": "Major"
   },
   {
    "name": "Palm Beach",
    "tier": "Major"
   },
   {
    "name": "Orlando",
    "tier": "Major"
   },
   {
    "name": "Tampa",
    "tier": "Major"
   },
   {
    "name": "St. Petersburg / Clearwater",
    "tier": "Mid"
   },
   {
    "name": "Jacksonville",
    "tier": "Major"
   },
   {
    "name": "Southwest Florida (Fort Myers, Naples, Sarasota)",
    "tier": "Mid"
   },
   {
    "name": "Space Coast / Daytona (Melbourne, Daytona Beach)",
    "tier": "Mid"
   },
   {
    "name": "Panhandle / Tallahassee (Pensacola, Panama City, Tallahassee)",
    "tier": "Mid"
   },
   {
    "name": "Gainesville / Ocala / North Central",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Georgia",
  "regions": [
   {
    "name": "Atlanta Core",
    "tier": "Major"
   },
   {
    "name": "Atlanta North Suburbs (Sandy Springs, Alpharetta, Marietta)",
    "tier": "Major"
   },
   {
    "name": "Atlanta South / East Suburbs (Decatur, Stockbridge, Conyers)",
    "tier": "Mid"
   },
   {
    "name": "Savannah / Coast",
    "tier": "Mid"
   },
   {
    "name": "Augusta",
    "tier": "Mid"
   },
   {
    "name": "Macon / Columbus",
    "tier": "Mid"
   },
   {
    "name": "North Georgia (Athens, Gainesville, Dalton)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Hawaii",
  "regions": [
   {
    "name": "Honolulu / Oahu",
    "tier": "Mid"
   },
   {
    "name": "Neighbor Islands (Maui, Big Island, Kauai)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Idaho",
  "regions": [
   {
    "name": "Boise / Treasure Valley",
    "tier": "Mid"
   },
   {
    "name": "Eastern Idaho (Idaho Falls, Pocatello, Twin Falls)",
    "tier": "Small"
   },
   {
    "name": "North Idaho (Coeur d'Alene, Lewiston)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Illinois",
  "regions": [
   {
    "name": "Chicago Core",
    "tier": "Major"
   },
   {
    "name": "Chicago North Suburbs (Evanston, Skokie, Waukegan)",
    "tier": "Major"
   },
   {
    "name": "Chicago West Suburbs (Naperville, Aurora, Elgin)",
    "tier": "Major"
   },
   {
    "name": "Chicago South Suburbs (Joliet, Tinley Park, Hammond side)",
    "tier": "Mid"
   },
   {
    "name": "Rockford / Northwest",
    "tier": "Small"
   },
   {
    "name": "Peoria / Bloomington-Normal",
    "tier": "Mid"
   },
   {
    "name": "Springfield / Decatur / Central",
    "tier": "Small"
   },
   {
    "name": "Southern Illinois (East St. Louis, Carbondale)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Indiana",
  "regions": [
   {
    "name": "Indianapolis",
    "tier": "Major"
   },
   {
    "name": "Fort Wayne",
    "tier": "Mid"
   },
   {
    "name": "South Bend / Northern Indiana",
    "tier": "Mid"
   },
   {
    "name": "Evansville / Southwest",
    "tier": "Small"
   },
   {
    "name": "Lafayette / Terre Haute / West Central",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Iowa",
  "regions": [
   {
    "name": "Des Moines",
    "tier": "Mid"
   },
   {
    "name": "Cedar Rapids / Iowa City",
    "tier": "Mid"
   },
   {
    "name": "Davenport / Quad Cities",
    "tier": "Small"
   },
   {
    "name": "Sioux City / Western Iowa",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Kansas",
  "regions": [
   {
    "name": "Wichita",
    "tier": "Mid"
   },
   {
    "name": "Kansas City Kansas / Overland Park",
    "tier": "Mid"
   },
   {
    "name": "Topeka / Western Kansas",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Kentucky",
  "regions": [
   {
    "name": "Louisville",
    "tier": "Major"
   },
   {
    "name": "Lexington",
    "tier": "Mid"
   },
   {
    "name": "Northern Kentucky (Covington, Florence — Cincinnati suburbs)",
    "tier": "Mid"
   },
   {
    "name": "Western / Eastern Kentucky (Bowling Green, Paducah, Ashland)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Louisiana",
  "regions": [
   {
    "name": "New Orleans",
    "tier": "Major"
   },
   {
    "name": "Baton Rouge",
    "tier": "Mid"
   },
   {
    "name": "Shreveport / Northwest",
    "tier": "Mid"
   },
   {
    "name": "Lafayette / Lake Charles",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "Maine",
  "regions": [
   {
    "name": "Portland / Southern Maine",
    "tier": "Mid"
   },
   {
    "name": "Bangor / Northern Maine",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Maryland",
  "regions": [
   {
    "name": "Baltimore",
    "tier": "Major"
   },
   {
    "name": "DC Suburbs (Montgomery County, Prince George's County)",
    "tier": "Major"
   },
   {
    "name": "Annapolis / Eastern Shore",
    "tier": "Small"
   },
   {
    "name": "Western Maryland (Frederick, Hagerstown, Cumberland)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Massachusetts",
  "regions": [
   {
    "name": "Boston Core",
    "tier": "Major"
   },
   {
    "name": "Boston North / West Suburbs (Cambridge, Somerville, Waltham, Lowell)",
    "tier": "Major"
   },
   {
    "name": "South Shore / Cape Cod (Quincy, Brockton, Hyannis)",
    "tier": "Mid"
   },
   {
    "name": "Worcester / Central",
    "tier": "Mid"
   },
   {
    "name": "Springfield / Western Massachusetts",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "Michigan",
  "regions": [
   {
    "name": "Detroit Core",
    "tier": "Major"
   },
   {
    "name": "Detroit Suburbs (Oakland County, Macomb County)",
    "tier": "Major"
   },
   {
    "name": "Grand Rapids / West Michigan",
    "tier": "Mid"
   },
   {
    "name": "Lansing",
    "tier": "Mid"
   },
   {
    "name": "Flint / Saginaw / Bay City",
    "tier": "Small"
   },
   {
    "name": "Ann Arbor / Jackson",
    "tier": "Mid"
   },
   {
    "name": "Northern Michigan / Upper Peninsula (Traverse City, Marquette)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Minnesota",
  "regions": [
   {
    "name": "Minneapolis–St. Paul",
    "tier": "Major"
   },
   {
    "name": "Rochester / Southeast",
    "tier": "Small"
   },
   {
    "name": "Duluth / North",
    "tier": "Small"
   },
   {
    "name": "St. Cloud / Western Minnesota",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Mississippi",
  "regions": [
   {
    "name": "Jackson",
    "tier": "Mid"
   },
   {
    "name": "Gulf Coast (Biloxi, Gulfport)",
    "tier": "Mid"
   },
   {
    "name": "Northern Mississippi (Tupelo, Oxford, Southaven)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Missouri",
  "regions": [
   {
    "name": "St. Louis",
    "tier": "Major"
   },
   {
    "name": "Kansas City Missouri",
    "tier": "Major"
   },
   {
    "name": "Springfield / Southwest",
    "tier": "Mid"
   },
   {
    "name": "Columbia / Jefferson City",
    "tier": "Small"
   },
   {
    "name": "Southeast / Northern Missouri (Cape Girardeau, St. Joseph)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Montana",
  "regions": [
   {
    "name": "Billings / Southeast",
    "tier": "Small"
   },
   {
    "name": "Bozeman / Helena / Central",
    "tier": "Small"
   },
   {
    "name": "Missoula / Kalispell / West",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Nebraska",
  "regions": [
   {
    "name": "Omaha",
    "tier": "Mid"
   },
   {
    "name": "Lincoln",
    "tier": "Mid"
   },
   {
    "name": "Central / Western Nebraska (Grand Island, Kearney, North Platte)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Nevada",
  "regions": [
   {
    "name": "Las Vegas",
    "tier": "Major"
   },
   {
    "name": "Reno / Sparks",
    "tier": "Mid"
   },
   {
    "name": "Rural Nevada (Elko, Carson City, Ely)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "New Hampshire",
  "regions": [
   {
    "name": "Manchester / Nashua",
    "tier": "Mid"
   },
   {
    "name": "Seacoast / Northern New Hampshire (Portsmouth, Concord, Conway)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "New Jersey",
  "regions": [
   {
    "name": "North Jersey (Newark, Jersey City, Paterson)",
    "tier": "Major"
   },
   {
    "name": "Central Jersey (Edison, New Brunswick, Trenton)",
    "tier": "Major"
   },
   {
    "name": "South Jersey (Camden, Cherry Hill, Vineland)",
    "tier": "Mid"
   },
   {
    "name": "Jersey Shore (Toms River, Atlantic City, Asbury Park)",
    "tier": "Mid"
   },
   {
    "name": "Northwest New Jersey (Morristown, Sparta, Phillipsburg)",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "New Mexico",
  "regions": [
   {
    "name": "Albuquerque",
    "tier": "Mid"
   },
   {
    "name": "Santa Fe / Northern New Mexico",
    "tier": "Small"
   },
   {
    "name": "Las Cruces / Southeast Oil Patch (Hobbs, Carlsbad, Roswell)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "New York",
  "regions": [
   {
    "name": "Manhattan",
    "tier": "Major"
   },
   {
    "name": "Brooklyn / Queens",
    "tier": "Major"
   },
   {
    "name": "Bronx / Staten Island",
    "tier": "Major"
   },
   {
    "name": "Long Island (Nassau, Suffolk)",
    "tier": "Major"
   },
   {
    "name": "Westchester / Hudson Valley (White Plains, Poughkeepsie)",
    "tier": "Major"
   },
   {
    "name": "Buffalo / Niagara",
    "tier": "Mid"
   },
   {
    "name": "Rochester",
    "tier": "Mid"
   },
   {
    "name": "Syracuse / Central New York",
    "tier": "Mid"
   },
   {
    "name": "Albany / Capital District",
    "tier": "Mid"
   },
   {
    "name": "Binghamton / Southern Tier",
    "tier": "Small"
   },
   {
    "name": "North Country / Adirondacks (Watertown, Plattsburgh, Utica)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "North Carolina",
  "regions": [
   {
    "name": "Charlotte",
    "tier": "Major"
   },
   {
    "name": "Raleigh",
    "tier": "Major"
   },
   {
    "name": "Durham / Chapel Hill",
    "tier": "Mid"
   },
   {
    "name": "Greensboro / Winston-Salem (Triad)",
    "tier": "Mid"
   },
   {
    "name": "Asheville / Western North Carolina",
    "tier": "Mid"
   },
   {
    "name": "Wilmington / Coast",
    "tier": "Mid"
   },
   {
    "name": "Fayetteville / Eastern North Carolina",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "North Dakota",
  "regions": [
   {
    "name": "Fargo / Eastern North Dakota",
    "tier": "Small"
   },
   {
    "name": "Bismarck / Minot / Bakken Oil Patch (Williston, Dickinson)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Ohio",
  "regions": [
   {
    "name": "Columbus",
    "tier": "Major"
   },
   {
    "name": "Cleveland",
    "tier": "Major"
   },
   {
    "name": "Cincinnati",
    "tier": "Major"
   },
   {
    "name": "Dayton",
    "tier": "Mid"
   },
   {
    "name": "Akron / Canton",
    "tier": "Mid"
   },
   {
    "name": "Toledo",
    "tier": "Mid"
   },
   {
    "name": "Youngstown / Northeast",
    "tier": "Small"
   },
   {
    "name": "Southeast / Appalachian Ohio (Athens, Marietta, Portsmouth)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Oklahoma",
  "regions": [
   {
    "name": "Oklahoma City",
    "tier": "Major"
   },
   {
    "name": "Tulsa",
    "tier": "Mid"
   },
   {
    "name": "Norman / Lawton / South Central",
    "tier": "Mid"
   },
   {
    "name": "Panhandle / Western Oklahoma (Enid, Woodward)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Oregon",
  "regions": [
   {
    "name": "Portland",
    "tier": "Major"
   },
   {
    "name": "Eugene / Salem (Willamette Valley)",
    "tier": "Mid"
   },
   {
    "name": "Bend / Central Oregon",
    "tier": "Mid"
   },
   {
    "name": "Southern / Eastern Oregon (Medford, Pendleton, Ontario)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Pennsylvania",
  "regions": [
   {
    "name": "Philadelphia Core",
    "tier": "Major"
   },
   {
    "name": "Philadelphia Suburbs (King of Prussia, Chester, Bucks County)",
    "tier": "Major"
   },
   {
    "name": "Pittsburgh",
    "tier": "Major"
   },
   {
    "name": "Harrisburg / Central Pennsylvania",
    "tier": "Mid"
   },
   {
    "name": "Lehigh Valley (Allentown, Bethlehem, Easton)",
    "tier": "Mid"
   },
   {
    "name": "Scranton / Wilkes-Barre",
    "tier": "Mid"
   },
   {
    "name": "Erie / Northwest Pennsylvania",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Rhode Island",
  "regions": [
   {
    "name": "Rhode Island (Providence, Warwick, Newport)",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "South Carolina",
  "regions": [
   {
    "name": "Charleston",
    "tier": "Mid"
   },
   {
    "name": "Columbia",
    "tier": "Mid"
   },
   {
    "name": "Greenville / Spartanburg (Upstate)",
    "tier": "Mid"
   },
   {
    "name": "Myrtle Beach / Coast",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "South Dakota",
  "regions": [
   {
    "name": "Sioux Falls / Eastern South Dakota",
    "tier": "Mid"
   },
   {
    "name": "Rapid City / Western South Dakota",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Tennessee",
  "regions": [
   {
    "name": "Nashville",
    "tier": "Major"
   },
   {
    "name": "Memphis",
    "tier": "Major"
   },
   {
    "name": "Knoxville",
    "tier": "Mid"
   },
   {
    "name": "Chattanooga",
    "tier": "Mid"
   },
   {
    "name": "Tri-Cities / Rural Tennessee (Johnson City, Clarksville, Jackson)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Texas",
  "regions": [
   {
    "name": "Houston Core",
    "tier": "Major"
   },
   {
    "name": "Houston North (The Woodlands, Conroe, Humble)",
    "tier": "Major"
   },
   {
    "name": "Houston South / Galveston (Pearland, League City, Galveston)",
    "tier": "Mid"
   },
   {
    "name": "Dallas Core",
    "tier": "Major"
   },
   {
    "name": "Fort Worth",
    "tier": "Major"
   },
   {
    "name": "Dallas North Suburbs (Plano, Frisco, McKinney, Denton)",
    "tier": "Major"
   },
   {
    "name": "Austin",
    "tier": "Major"
   },
   {
    "name": "San Antonio",
    "tier": "Major"
   },
   {
    "name": "El Paso",
    "tier": "Mid"
   },
   {
    "name": "Rio Grande Valley (McAllen, Brownsville, Harlingen)",
    "tier": "Mid"
   },
   {
    "name": "Corpus Christi / Coastal Bend",
    "tier": "Mid"
   },
   {
    "name": "Lubbock / Amarillo (Panhandle)",
    "tier": "Mid"
   },
   {
    "name": "Midland / Odessa Oil Patch",
    "tier": "Mid"
   },
   {
    "name": "East Texas (Tyler, Longview, Texarkana)",
    "tier": "Mid"
   },
   {
    "name": "Waco / College Station / Central Texas",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "Utah",
  "regions": [
   {
    "name": "Salt Lake City",
    "tier": "Major"
   },
   {
    "name": "Wasatch Front (Provo, Ogden, Layton)",
    "tier": "Mid"
   },
   {
    "name": "Southern Utah (St. George, Cedar City)",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "Vermont",
  "regions": [
   {
    "name": "Vermont (Burlington, Montpelier, Rutland)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Virginia",
  "regions": [
   {
    "name": "Northern Virginia (Arlington, Alexandria, Fairfax)",
    "tier": "Major"
   },
   {
    "name": "Richmond",
    "tier": "Major"
   },
   {
    "name": "Virginia Beach / Norfolk (Hampton Roads)",
    "tier": "Major"
   },
   {
    "name": "Roanoke / Southwest Virginia",
    "tier": "Mid"
   },
   {
    "name": "Charlottesville / Shenandoah Valley",
    "tier": "Small"
   },
   {
    "name": "Fredericksburg / Central Virginia",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "Washington",
  "regions": [
   {
    "name": "Seattle Core",
    "tier": "Major"
   },
   {
    "name": "Seattle Eastside (Bellevue, Redmond, Kirkland)",
    "tier": "Major"
   },
   {
    "name": "Tacoma / South Sound",
    "tier": "Major"
   },
   {
    "name": "Spokane",
    "tier": "Mid"
   },
   {
    "name": "Vancouver WA / Southwest Washington",
    "tier": "Mid"
   },
   {
    "name": "Central Washington (Yakima, Tri-Cities, Wenatchee)",
    "tier": "Mid"
   }
  ]
 },
 {
  "state": "West Virginia",
  "regions": [
   {
    "name": "Charleston / Huntington",
    "tier": "Small"
   },
   {
    "name": "Morgantown / Eastern Panhandle (Martinsburg)",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Wisconsin",
  "regions": [
   {
    "name": "Milwaukee",
    "tier": "Major"
   },
   {
    "name": "Madison",
    "tier": "Mid"
   },
   {
    "name": "Green Bay / Appleton (Fox Valley)",
    "tier": "Mid"
   },
   {
    "name": "Eau Claire / Western Wisconsin",
    "tier": "Small"
   },
   {
    "name": "Wausau / Northwoods",
    "tier": "Small"
   }
  ]
 },
 {
  "state": "Wyoming",
  "regions": [
   {
    "name": "Cheyenne / Casper",
    "tier": "Small"
   },
   {
    "name": "Western / Energy Wyoming (Jackson, Rock Springs, Gillette)",
    "tier": "Small"
   }
  ]
 }
];
const US_TIER_RATES_USD = { Major: 6000, Mid: 3000, Small: 1500 };
