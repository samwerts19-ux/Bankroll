# Batch 3: US places, history and civics. Format: answers ";" aliases "|".

PROMPTS = [
  ("st-birds", "A US state bird", "Northern Cardinal|Cardinal; Northern Mockingbird|Mockingbird; Western Meadowlark|Meadowlark; American Robin|Robin; "
   "American Goldfinch|Goldfinch|Eastern Goldfinch|Willow Goldfinch; Eastern Bluebird|Bluebird|Mountain Bluebird|Western Bluebird; "
   "Brown Thrasher|Thrasher; Yellowhammer|Northern Flicker; Willow Ptarmigan|Ptarmigan; Cactus Wren|Wren|Carolina Wren; California Quail|Quail; "
   "Lark Bunting; Blue Hen|Blue Hen Chicken; Nene|Hawaiian Goose|Nēnē; Brown Pelican|Pelican; Black-capped Chickadee|Chickadee; Baltimore Oriole|Oriole; "
   "Wild Turkey|Turkey; Common Loon|Loon; Ring-necked Pheasant|Pheasant; Hermit Thrush; Purple Finch|Finch; Roadrunner|Greater Roadrunner; "
   "Bluebird; Scissor-tailed Flycatcher|Flycatcher; Rhode Island Red; Wood Thrush; California Gull|Gull|Seagull; Ruffed Grouse|Grouse; "
   "Mountain Bluebird; American Woodcock; Rose Hen; Mallard"),
  ("st-largest-city", "The largest city in a US state", "New York City|New York|NYC; Los Angeles|LA; Chicago; Houston; Phoenix; Philadelphia|Philly; Jacksonville; "
   "Columbus; Charlotte; Indianapolis|Indy; Seattle; Denver; Nashville; Detroit; Boston; Portland; Las Vegas|Vegas; Louisville; Baltimore; Milwaukee; "
   "Albuquerque; Wichita; Omaha; Virginia Beach; Minneapolis; New Orleans; Honolulu; Kansas City; Atlanta; Huntsville; Memphis; Anchorage; Little Rock; "
   "Bridgeport; Wilmington; Boise; Des Moines; Jackson; Billings; Manchester; Newark; Fargo; Oklahoma City|OKC; Providence; Sioux Falls; Salt Lake City|SLC; "
   "Burlington; Charleston; Cheyenne; Birmingham"),
  ("founders", "A Declaration of Independence signer (last name)", "John Hancock|Hancock; Thomas Jefferson|Jefferson; John Adams|Adams; Samuel Adams|Sam Adams; Benjamin Franklin|Ben Franklin|Franklin; "
   "Roger Sherman|Sherman; Benjamin Rush|Rush; Charles Carroll|Carroll; Richard Henry Lee|Lee; Francis Lightfoot Lee; Button Gwinnett|Gwinnett; "
   "Elbridge Gerry|Gerry; John Witherspoon|Witherspoon; Caesar Rodney|Rodney; Stephen Hopkins|Hopkins; Robert Morris|Morris; Lewis Morris; Lyman Hall|Hall; "
   "George Walton|Walton; William Hooper|Hooper; Joseph Hewes|Hewes; John Penn|Penn; Edward Rutledge|Rutledge; Thomas Heyward|Heyward; Thomas Lynch|Lynch; "
   "Arthur Middleton|Middleton; Samuel Chase|Chase; William Paca|Paca; Thomas Stone|Stone; George Wythe|Wythe; Benjamin Harrison|Harrison; Thomas Nelson|Nelson; "
   "Carter Braxton|Braxton; George Read|Read; Thomas McKean|McKean; George Clymer|Clymer; James Smith|Smith; George Taylor|Taylor; James Wilson|Wilson; "
   "George Ross|Ross; John Morton|Morton; Robert Treat Paine|Paine; Josiah Bartlett|Bartlett; William Whipple|Whipple; Matthew Thornton|Thornton; "
   "William Ellery|Ellery; Samuel Huntington|Huntington; William Williams|Williams; Oliver Wolcott|Wolcott; William Floyd|Floyd; Philip Livingston|Livingston; "
   "Francis Lewis|Lewis; Richard Stockton|Stockton; John Hart|Hart; Abraham Clark|Clark; Francis Hopkinson|Hopkinson"),
  ("sec-of-state", "A US Secretary of State (last name is fine)", "Thomas Jefferson|Jefferson; Edmund Randolph|Randolph; Timothy Pickering|Pickering; John Marshall|Marshall|George Marshall; "
   "James Madison|Madison; Robert Smith|Smith; James Monroe|Monroe; John Quincy Adams|Adams; Henry Clay|Clay; Martin Van Buren|Van Buren; Edward Livingston|Livingston; "
   "Louis McLane|McLane; John Forsyth|Forsyth; Daniel Webster|Webster; Abel Upshur|Upshur; John C. Calhoun|Calhoun; James Buchanan|Buchanan; John Clayton|Clayton; "
   "Edward Everett|Everett; William Marcy|Marcy; Lewis Cass|Cass; Jeremiah Black|Black; William Seward|Seward; Elihu Washburne|Washburne; Hamilton Fish|Fish; "
   "William Evarts|Evarts; James Blaine|Blaine; Frederick Frelinghuysen|Frelinghuysen; Thomas Bayard|Bayard; John W. Foster|Foster; Walter Gresham|Gresham; "
   "Richard Olney|Olney; John Sherman|Sherman; William Day|Day; John Hay|Hay; Elihu Root|Root; Robert Bacon|Bacon; Philander Knox|Knox; William Jennings Bryan|Bryan; "
   "Robert Lansing|Lansing; Bainbridge Colby|Colby; Charles Evans Hughes|Hughes; Frank Kellogg|Kellogg; Henry Stimson|Stimson; Cordell Hull|Hull; "
   "Edward Stettinius|Stettinius; James Byrnes|Byrnes; Dean Acheson|Acheson; John Foster Dulles|Dulles; Christian Herter|Herter; Dean Rusk|Rusk; "
   "William Rogers|Rogers; Henry Kissinger|Kissinger; Cyrus Vance|Vance; Edmund Muskie|Muskie; Alexander Haig|Haig; George Shultz|Shultz; James Baker|Baker; "
   "Lawrence Eagleburger|Eagleburger; Warren Christopher|Christopher; Madeleine Albright|Albright; Colin Powell|Powell; Condoleezza Rice|Rice|Condi Rice; "
   "Hillary Clinton|Clinton; John Kerry|Kerry; Rex Tillerson|Tillerson; Mike Pompeo|Pompeo; Antony Blinken|Blinken; Marco Rubio|Rubio"),
  ("fed-holidays", "A US federal holiday", "New Year's Day|New Years Day|New Year's|New Years; Martin Luther King Jr. Day|MLK Day|Martin Luther King Day; "
   "Presidents' Day|Presidents Day|Washington's Birthday; Memorial Day; Juneteenth; Independence Day|Fourth of July|July 4th|July Fourth; Labor Day; "
   "Columbus Day|Indigenous Peoples' Day|Indigenous Peoples Day; Veterans Day; Thanksgiving|Thanksgiving Day; Christmas|Christmas Day; Inauguration Day"),
  ("route66", "A state Route 66 passes through", "Illinois; Missouri; Kansas; Oklahoma; Texas; New Mexico; Arizona; California"),
  ("appalachian-trail", "A state the Appalachian Trail passes through", "Georgia; North Carolina; Tennessee; Virginia; West Virginia; Maryland; Pennsylvania; "
   "New Jersey; New York; Connecticut; Massachusetts; Vermont; New Hampshire; Maine"),
  ("st-double-letter", "A US state with a double letter (e.g. Hawaii)", "Hawaii; Tennessee; Mississippi; Missouri; Massachusetts; Connecticut; Pennsylvania; Illinois; Minnesota"),
  ("st-panhandle", "A US state with a panhandle", "Florida; Oklahoma; Texas; Idaho; Alaska; West Virginia; Maryland; Nebraska; Connecticut; Pennsylvania"),
  ("smithsonian", "A Smithsonian museum or the National Zoo", "National Air and Space Museum|Air and Space Museum|Air and Space; "
   "National Museum of Natural History|Natural History Museum|Natural History; National Museum of American History|American History Museum|American History; "
   "National Museum of African American History and Culture|African American History Museum|NMAAHC; National Museum of the American Indian|American Indian Museum; "
   "National Portrait Gallery|Portrait Gallery; Smithsonian American Art Museum|American Art Museum; Hirshhorn Museum|Hirshhorn; Freer Gallery|Freer; "
   "Sackler Gallery|Sackler; National Museum of Asian Art|Asian Art Museum; National Museum of African Art|African Art Museum; Renwick Gallery|Renwick; "
   "National Postal Museum|Postal Museum; Arts and Industries Building; Smithsonian Castle|Castle; Anacostia Community Museum|Anacostia; "
   "Cooper Hewitt|Cooper-Hewitt; Udvar-Hazy Center|Udvar-Hazy|Steven F. Udvar-Hazy Center; National Zoo|Zoo|National Zoological Park; "
   "National Museum of the American Latino|American Latino Museum; American Women's History Museum|Women's History Museum"),
  ("vegas", "A Las Vegas casino or resort", "Bellagio; Caesars Palace|Caesars; MGM Grand|MGM; The Venetian|Venetian; Palazzo|The Palazzo; Wynn|Wynn Las Vegas; Encore; "
   "Aria; Cosmopolitan|The Cosmopolitan; Mandalay Bay|Mandalay; Luxor; Excalibur; New York-New York|New York New York; Paris Las Vegas|Paris; Planet Hollywood; "
   "Flamingo; The Mirage|Mirage; Treasure Island|TI; Circus Circus; Stratosphere|The Strat|Strat; Sahara|SLS; Resorts World; Fontainebleau; Tropicana; "
   "Harrah's|Harrahs; The Linq|Linq; Bally's|Ballys|Horseshoe; Golden Nugget; Binion's|Binions; Fremont|Fremont Hotel; El Cortez; The D; Four Queens; "
   "Golden Gate; Plaza; Downtown Grand; Circa; Rio; Palms; Hard Rock|Virgin Hotels; Red Rock; Green Valley Ranch; M Resort; Sunset Station; Orleans|The Orleans; "
   "Gold Coast; South Point; Sam's Town; Westgate; Riviera; Stardust; Sands; Dunes; Desert Inn; Frontier|New Frontier; Aladdin; Hacienda; Imperial Palace; "
   "Monte Carlo|Park MGM; Vdara; Delano; Mandarin Oriental|Waldorf Astoria; Nobu; Cromwell|The Cromwell; Ellis Island; Durango; Hilton; Elara; Tuscany; "
   "Silverton; Arizona Charlie's; Boulder Station; Palace Station; Texas Station; Santa Fe Station; Aliante; Cannery; El Rancho; Thunderbird; Showboat; "
   "Landmark"),
  ("disney-parks", "A Disney World or Disneyland park or land", "Magic Kingdom; Epcot|EPCOT; Hollywood Studios; Animal Kingdom; Disneyland; "
   "California Adventure|Disney California Adventure; Typhoon Lagoon; Blizzard Beach; Disney Springs|Downtown Disney; Main Street USA|Main Street; "
   "Adventureland; Frontierland; Fantasyland; Tomorrowland; Liberty Square; New Orleans Square; Critter Country|Bayou Country; Mickey's Toontown|Toontown; "
   "Galaxy's Edge|Star Wars Galaxy's Edge; Toy Story Land; Pandora|Pandora The World of Avatar; Africa; Asia; DinoLand USA|DinoLand; Discovery Island; "
   "World Showcase; World Celebration; World Discovery; World Nature; Sunset Boulevard; Hollywood Boulevard; Echo Lake; Animation Courtyard; Grand Avenue; "
   "Commissary Lane; Pixar Pier; Avengers Campus; Cars Land; Paradise Gardens Park; Grizzly Peak; Buena Vista Street; San Fransokyo Square; Hollywood Land; "
   "Tropical Americas; Mickey's Toontown Fair; Storybook Circus; Celebration Plaza; Dinoland; Disneyland Paris; Tokyo Disneyland; Tokyo DisneySea|DisneySea; "
   "Hong Kong Disneyland; Shanghai Disneyland; Walt Disney Studios Park|Disney Adventure World"),
  ("theme-parks", "A US amusement or theme park", "Disneyland; Disney World|Walt Disney World; Universal Studios|Universal; Islands of Adventure; Epic Universe; "
   "SeaWorld; Busch Gardens; Six Flags|Six Flags Magic Mountain|Magic Mountain|Six Flags Great Adventure|Great Adventure|Six Flags Over Texas|Six Flags Great America; "
   "Cedar Point; Knott's Berry Farm|Knotts Berry Farm|Knott's; Kings Island; Kings Dominion; Carowinds; Dollywood; Hersheypark|Hershey Park; Legoland; "
   "Silver Dollar City; Holiday World; Kennywood; Canobie Lake Park; Lake Compounce; Coney Island|Luna Park; Santa Cruz Beach Boardwalk; Lagoon; Elitch Gardens; "
   "Worlds of Fun; Valleyfair; Dorney Park; Michigan's Adventure; Kings Dominion; Knoebels; Indiana Beach; Silverwood; Adventureland; Wild Adventures; "
   "Morey's Piers; Playland; Waldameer; Story Land; Kemah Boardwalk; Frontier City; Hersheypark; Great Wolf Lodge; Schlitterbahn; Typhoon Lagoon; "
   "Blizzard Beach; Volcano Bay; Aquatica; Discovery Cove; Gilroy Gardens; California's Great America|Great America; Castle Park; Pacific Park; "
   "Belmont Park; Wonderland; Fun Spot; Old Town; Funtown Splashtown; Quassy; Clementon Park; Idlewild; Kiddieland; Gatorland; Kentucky Kingdom; "
   "Cypress Gardens; Universal Orlando; Universal Hollywood; Darien Lake; Great Escape; Enchanted Forest; Oaks Park; Wild Waves; Magic Springs; Kiddie Park; "
   "Lake Winnepesaukah|Lake Winnie; Arnolds Park; Bay Beach; Joyland; Wonderland Park; Lakeside; Cliff's Amusement Park|Cliffs; Castles n' Coasters"),
  ("newspapers", "A US newspaper or news network", "New York Times|NYT|NY Times|Times; Washington Post|WaPo|Post; Wall Street Journal|WSJ|Journal; USA Today; "
   "Los Angeles Times|LA Times; Chicago Tribune|Tribune; Boston Globe|Globe; New York Post|NY Post; Daily News|New York Daily News; Chicago Sun-Times|Sun-Times; "
   "Miami Herald|Herald; San Francisco Chronicle|Chronicle; Houston Chronicle; Dallas Morning News; Philadelphia Inquirer|Inquirer; Seattle Times; Denver Post; "
   "Atlanta Journal-Constitution|AJC; Star Tribune; Detroit Free Press|Free Press; Tampa Bay Times; Arizona Republic; Baltimore Sun|Sun; Newsday; "
   "Christian Science Monitor; Washington Times; Orange County Register|Register; Plain Dealer|Cleveland Plain Dealer; Oregonian; Kansas City Star|Star; "
   "Sacramento Bee|Bee; Las Vegas Review-Journal|Review-Journal; Boston Herald; New York Herald; Village Voice; CNN; Fox News|Fox; MSNBC; CNBC; NBC|NBC News; "
   "CBS|CBS News; ABC|ABC News; PBS|NewsHour|PBS NewsHour; NPR; C-SPAN|CSPAN; Bloomberg; Newsmax; NewsNation; ESPN; Associated Press|AP; Reuters; Axios; "
   "Politico; Huffington Post|HuffPost; BuzzFeed News; Vox; Fox Business; Telemundo; Univision; Weather Channel; HLN; Al Jazeera; BBC|BBC News; Time; Newsweek; "
   "The Atlantic; New Yorker|The New Yorker; Hill|The Hill; Daily Beast; Drudge Report|Drudge; Breitbart; Salon; Slate; Business Insider|Insider; Forbes; "
   "Fortune; Barron's|Barrons; Financial Times|FT; Pittsburgh Post-Gazette|Post-Gazette; St. Louis Post-Dispatch|Post-Dispatch; Milwaukee Journal Sentinel; "
   "Star-Ledger; Hartford Courant|Courant; Detroit News; Indianapolis Star; Tennessean; Charlotte Observer; Courier-Journal; Times-Picayune; Austin American-Statesman; "
   "San Diego Union-Tribune|Union-Tribune; Honolulu Star-Advertiser; Anchorage Daily News; Salt Lake Tribune; Deseret News; Omaha World-Herald; Des Moines Register"),
  ("kennedys", "A member of the Kennedy family", "John F. Kennedy|JFK|John Kennedy|Jack Kennedy; Robert F. Kennedy|RFK|Robert Kennedy|Bobby Kennedy; Ted Kennedy|Edward Kennedy|Teddy Kennedy; "
   "Joseph P. Kennedy|Joe Kennedy|Joseph Kennedy; Rose Kennedy; Jacqueline Kennedy|Jackie Kennedy|Jackie O|Jacqueline Kennedy Onassis; John F. Kennedy Jr.|JFK Jr|John Jr; "
   "Caroline Kennedy|Caroline; Ethel Kennedy|Ethel; Eunice Kennedy Shriver|Eunice Shriver|Eunice; Rosemary Kennedy|Rosemary; Kathleen Kennedy|Kick Kennedy|Kick; "
   "Patricia Kennedy Lawford|Pat Kennedy|Patricia; Jean Kennedy Smith|Jean; Joseph P. Kennedy Jr.|Joe Jr; Robert F. Kennedy Jr.|RFK Jr|Bobby Kennedy Jr; "
   "Maria Shriver|Maria; Patrick Kennedy|Patrick; Joe Kennedy III; Kerry Kennedy|Kerry; Kathleen Kennedy Townsend|Kathleen; Rory Kennedy|Rory; Ted Kennedy Jr.; "
   "Michael Kennedy; David Kennedy; Christopher Lawford; Arnold Schwarzenegger|Schwarzenegger; Sargent Shriver|Shriver; Peter Lawford|Lawford; Jack Schlossberg|Schlossberg; "
   "Carolyn Bessette-Kennedy|Carolyn Bessette; Victoria Reggie Kennedy|Vicki Kennedy; Conor Kennedy|Conor; Max Kennedy; Douglas Kennedy; Courtney Kennedy; Mary Kennedy; "
   "Patrick Bouvier Kennedy; Arabella Kennedy; Anthony Shriver; Bobby Shriver; Timothy Shriver"),
  ("hamilton-chars", "A character in the musical Hamilton", "Alexander Hamilton|Hamilton; Aaron Burr|Burr; Eliza Hamilton|Eliza|Eliza Schuyler; Angelica Schuyler|Angelica; "
   "Peggy Schuyler|Peggy; George Washington|Washington; Thomas Jefferson|Jefferson; James Madison|Madison; King George III|King George; Hercules Mulligan|Mulligan; "
   "Marquis de Lafayette|Lafayette; John Laurens|Laurens; Philip Hamilton|Philip; Maria Reynolds|Maria; James Reynolds|Reynolds; Samuel Seabury|Seabury; "
   "Charles Lee|Lee; George Eacker|Eacker; Philip Schuyler|Schuyler; Theodosia|Theodosia Burr; John Adams|Adams; Sally Hemings; Martha Washington"),
  ("pledge-words", "A word in the Pledge of Allegiance", "I; pledge; allegiance; to; flag; of; United; States; America; and; republic; for; which; it; stands; one; "
   "nation; under; God; indivisible; with; liberty; justice; all"),
  ("us-coins", "A US coin, current or historic", "Penny|Cent|One Cent|Lincoln Cent; Nickel|Five Cents|Jefferson Nickel|Buffalo Nickel; Dime|Ten Cents|Mercury Dime|Roosevelt Dime; "
   "Quarter|Quarter Dollar|Washington Quarter|State Quarter; Half Dollar|Half|Kennedy Half Dollar|Fifty Cents|Franklin Half Dollar; "
   "Dollar Coin|Silver Dollar|Sacagawea Dollar|Sacagawea|Susan B. Anthony Dollar|Susan B Anthony|Eisenhower Dollar|Morgan Dollar|Peace Dollar|Presidential Dollar; "
   "Half Cent; Two Cent Piece|Two Cents; Three Cent Piece|Three Cents|Trime; Half Dime; Twenty Cent Piece|Twenty Cents; Eagle|Gold Eagle|American Gold Eagle; "
   "Half Eagle; Quarter Eagle; Double Eagle; Silver Eagle|American Silver Eagle; Buffalo|American Buffalo|Gold Buffalo; Indian Head Penny|Wheat Penny|Steel Penny; "
   "Trade Dollar; Gold Dollar; Three Dollar Piece; Stella"),
]
