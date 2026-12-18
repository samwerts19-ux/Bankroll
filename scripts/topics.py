# Topic tags for the admin page's filter (the game ignores them).
# A prompt missing here is tagged "Other"; add new prompt ids to a list below.
TOPICS = {
  'Geography': '''landlocked africa europe asia samerica oceania caribbean stan borders-china borders-russia
    borders-germany borders-brazil equator danube four-letter soviet yugoslavia middle-east nato g20 monarchy
    cap-europe cap-africa cap-asia cap-americas canada australia mexico nordic central-america wonders new-wonders
    borders-france borders-india borders-austria borders-turkey borders-saudi borders-drc borders-peru-arg
    borders-spain-italy med-coast black-sea baltic-sea gulf-red-sea nile-basin rhine amazon andes alps himalaya
    nato-founders g7 opec brics realms old-country-names cap-mideast cap-oceania rivers-europe rivers-asia
    rivers-americas africa-waters deserts high-peaks volcanoes big-islands greek-islands caribbean-territories
    old-city-names commonwealth se-asia west-africa east-africa balkans land-countries ia-countries vowel-capitals
    canada-cities aus-cities bridges towers tube-lines paris rome eu''',
  'United States': '''great-lakes st-canada st-mississippi st-colonies st-twoword st-tennessee st-missouri st-midwest
    st-confederate st-notax st-nfl st-capital st-newengland national-parks st-coast st-colorado st-kentucky
    st-idaho-nevada st-penn st-georgia-texas st-mountain-time st-person st-nicknames big-us-cities st-end-a
    st-after-1860 st-atlantic capital-not-biggest us-territories hawaii-islands nyc-places military shuttles
    moonwalkers
    st-birds st-largest-city founders sec-of-state fed-holidays route66 appalachian-trail st-double-letter st-panhandle smithsonian vegas disney-parks theme-parks newspapers kennedys hamilton-chars pledge-words us-coins us-landmarks''',
  'Sports': '''summer-olympics winter-olympics nfl nba mlb nhl ivy slams big-ten sec bowls world-cup-hosts
    world-cup-finals premier-league super-bowl-qbs nba-mvps f1-champions f1-teams summer-sports winter-sports
    golfers tennis fighters racers martial-arts baseball-pitches-hits big-ten-sec-mascot
    triple-crown hr-500 nba-30k heisman sb-coaches wnba mls golf-terms hoops-terms football-terms baseball-terms hockey-terms tennis-terms soccer-terms bowling-terms skate-tricks yoga-poses racehorses heavyweights nfl-stadiums ballparks wimbledon nascar-tracks wrestlers olympians-us''',
  'Science & nature': '''noble-gas odd-symbol alkali halogen-gas precious place-element person-units si-units moons
    dwarf constellations clouds bones organs muscles marsupials flightless sharks gems one-letter planets dinosaurs
    cats alloys scientist-elements transition-metals ine-on-elements particles physicists bio-chem-scientists
    inventors bio-branches phobias raptors snakes cetaceans horses terriers-hounds conifers hormones viruses
    vitamins constellation-stars nobel languages-code
    dog-breeds-other flowers trees vegetables fruits big-cats-bears primates insects rocks-minerals weather cell-parts eye-ear-parts apple-products google-products social-apps keyboard-keys nasa-missions math-terms shapes compounds''',
  'History & people': '''presidents henry8 emperors first-ladies vice-presidents uk-pms justices generals
    civil-war-battles ww2-battles famous-ships philosophers-ancient philosophers-modern ancient-empires explorers
    wild-west pirates monarchs
    castle-parts armor-weapons civil-rights gangsters rev-war us-wars court-cases''',
  'Myth & faith': '''olympians roman-gods norse muses greek-myth egyptian-gods arthurian zodiac old-testament
    new-testament apostles hindu-gods''',
  'Books, film & TV': '''dwarfs reindeer princesses shakespeare austen-dickens oscars-00s pixar bond hogwarts lotr
    marvel dc star-wars harry-potter simpsons sitcom-friends-seinfeld the-office muppets cartoon-classics
    disney-animated ghibli best-picture-old hitchcock spielberg nolan-tarantino hbo stephen-king dystopias
    shakespeare-chars poets christie sherlock austen-bronte dickens-chars fictional-pets
    batman-villains spiderman-villains xmen thrones breaking-bad stranger-things parks-rec b99 spongebob scooby peanuts pooh toy-story shrek oz wonderland peter-pan-narnia roald-dahl dr-seuss bond-films bond-villains disney-villains tom-hanks dicaprio scorsese burton-anderson nickelodeon game-shows reality-tv hunger-games sitcoms-70s-90s star-trek late-night news-anchors mcu-films hp-spells disney-channel''',
  'Music & arts': '''beatles swift orchestra painters composers stones-queen-zep pop-groups beatles-songs rappers
    operas musicals famous-paintings dances ballets mj-madonna motown rat-brat-pack
    music-genres one-name-singers boy-bands christmas-songs disney-songs country-stars guitar-brands woodstock famous-duos music-terms springsteen-prince queen-elvis grammy-aoty magicians circus''',
  'Food & drink': '''citrus pasta cocktails cheeses breads french-pastry japanese-food spices italian-dishes
    mexican-dishes indian-dishes chinese-dishes se-asian-dishes
    fast-food sit-down-chains candy-bars cereals sodas pizza-toppings sandwiches desserts ice-cream beer-brands coffee-drinks thanksgiving apple-varieties cuts-of-beef liquors girl-scout-cookies cocktails-mod chefs''',
  'Money': '''money-faces fed-chairs euro currencies money-slang indexes bigtech cards investments
    wall-street-firms investors economists market-crashes statement-lines ratios crypto money-agencies taxes
    euro-legacy dollar-countries peso-franc-krona dow-companies finance-jobs insurance-terms real-estate-terms
    car-brands airlines retailers ceos shark-tank sneakers personal-finance trading-terms famous-brands-mascots hotel-chains''',
  'Games': '''chess-poker casino monopoly consoles nintendo pokemon151 board-games card-games chess-terms
    chess-champs poker-terms
    clue pokemon-types minecraft arcade-games fighting-game-chars''',
  'Words & language': '''greek-letters nato-alphabet romance un-languages months31 spanish-nums colors
    w-sun w-fire w-water w-book w-head w-back w-snow w-air w-ball w-house w-board w-fish w-light w-fly w-berry w-room w-stone w-cake syn-happy syn-big syn-small syn-fast syn-angry syn-said syn-cold''',
  'Everyday life': '''tools furniture shoes hats clothes fabrics boats school-subjects kitchen-tools baby-animals animal-groups toys party-games''',
}
TOPIC_OF = {pid: name for name, ids in TOPICS.items() for pid in ids.split()}
