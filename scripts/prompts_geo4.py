# Batch 4: countries, world cities and international groups. Format: answers ";" aliases "|".

UK = "United Kingdom|UK|Britain|Great Britain"
USA = "United States|USA|US|America|United States of America"

PROMPTS = [
  ("arab-league", "A member of the Arab League", "Algeria; Bahrain; Comoros; Djibouti; Egypt; Iraq; Jordan; Kuwait; Lebanon; Libya; Mauritania; Morocco; Oman; "
   "Palestine; Qatar; Saudi Arabia; Somalia; Sudan; Syria; Tunisia; United Arab Emirates|UAE|Emirates; Yemen"),
  ("asean", "A member of ASEAN", "Brunei; Cambodia; Indonesia; Laos; Malaysia; Myanmar|Burma; Philippines; Singapore; Thailand; Vietnam; Timor-Leste|East Timor"),
  ("schengen", "A country in the Schengen Area", "Austria; Belgium; Bulgaria; Croatia; Czechia|Czech Republic; Denmark; Estonia; Finland; France; Germany; Greece; "
   "Hungary; Iceland; Italy; Latvia; Liechtenstein; Lithuania; Luxembourg; Malta; Netherlands|Holland; Norway; Poland; Portugal; Romania; Slovakia; Slovenia; "
   "Spain; Sweden; Switzerland"),
  ("gcc-south-asia", "A Gulf state or a country in South Asia", "Saudi Arabia; United Arab Emirates|UAE|Emirates; Qatar; Kuwait; Bahrain; Oman; India; Pakistan; "
   "Bangladesh; Sri Lanka; Nepal; Bhutan; Maldives; Afghanistan"),
  ("eu-2004", "A country that joined the EU in 2004 or later", "Cyprus; Czechia|Czech Republic; Estonia; Hungary; Latvia; Lithuania; Malta; Poland; Slovakia; "
   "Slovenia; Bulgaria; Romania; Croatia"),
  ("portuguese-speaking", "A country where Portuguese is an official language", "Portugal; Brazil; Angola; Mozambique; Cabo Verde|Cape Verde; Guinea-Bissau; "
   "Sao Tome and Principe|São Tomé and Príncipe|Sao Tome; Timor-Leste|East Timor; Equatorial Guinea"),
  ("spanish-speaking", "A country where Spanish is an official language", "Spain; Mexico; Guatemala; Honduras; El Salvador; Nicaragua; Costa Rica; Panama; Cuba; "
   "Dominican Republic; Colombia; Venezuela; Ecuador; Peru; Bolivia; Chile; Argentina; Paraguay; Uruguay; Equatorial Guinea; Puerto Rico"),
  ("french-speaking", "A country where French is an official language", "France; Belgium; Switzerland; Luxembourg; Monaco; Canada; Haiti; Senegal; Mali; Niger; "
   "Chad; Ivory Coast|Cote d'Ivoire|Côte d'Ivoire; Burkina Faso; Guinea; Benin; Togo; Cameroon; Gabon; Republic of the Congo|Congo; DR Congo|Democratic Republic of the Congo|DRC; "
   "Central African Republic|CAR; Madagascar; Comoros; Djibouti; Rwanda; Burundi; Seychelles; Vanuatu; Equatorial Guinea"),
  ("island-countries", "An island country", "Japan; Philippines; Indonesia; Madagascar; Sri Lanka; Iceland; Ireland; United Kingdom|UK|Britain|Great Britain; "
   "New Zealand; Cuba; Jamaica; Haiti; Dominican Republic; Bahamas|The Bahamas; Barbados; Trinidad and Tobago|Trinidad; Grenada; Saint Lucia|St Lucia; "
   "Saint Vincent and the Grenadines|St Vincent; Antigua and Barbuda|Antigua; Dominica; Saint Kitts and Nevis|St Kitts; Taiwan; Singapore; Malta; Cyprus; "
   "Bahrain; Maldives; Mauritius; Seychelles; Comoros; Cabo Verde|Cape Verde; Sao Tome and Principe|Sao Tome; Fiji; Samoa; Tonga; Tuvalu; Nauru; Kiribati; "
   "Marshall Islands; Micronesia; Palau; Vanuatu; Solomon Islands; Papua New Guinea|PNG; Timor-Leste|East Timor; Brunei; Australia"),
  ("caucasus-central-asia", "A country in Central Asia or the Caucasus", "Kazakhstan; Kyrgyzstan; Tajikistan; Turkmenistan; Uzbekistan; Georgia; Armenia; Azerbaijan; "
   "Mongolia; Afghanistan"),
  ("eastern-europe", "A country in Eastern Europe", "Poland; Czechia|Czech Republic; Slovakia; Hungary; Romania; Bulgaria; Moldova; Ukraine; Belarus; Russia; "
   "Estonia; Latvia; Lithuania; Serbia; Croatia; Slovenia; Bosnia and Herzegovina|Bosnia; Montenegro; North Macedonia|Macedonia; Albania; Kosovo"),
  ("smallest-countries", "One of the 25 smallest countries by area", "Vatican City|Vatican|Holy See; Monaco; Nauru; Tuvalu; San Marino; Liechtenstein; Marshall Islands; "
   "Saint Kitts and Nevis|St Kitts and Nevis|St Kitts; Maldives; Malta; Grenada; Saint Vincent and the Grenadines|St Vincent; Barbados; Antigua and Barbuda|Antigua; "
   "Seychelles; Palau; Andorra; Saint Lucia|St Lucia; Micronesia; Singapore; Tonga; Dominica; Bahrain; Kiribati; Sao Tome and Principe|São Tomé and Príncipe|Sao Tome"),
  ("pop-100m", "A country with over 100 million people", f"China; India; {USA}; Indonesia; Pakistan; Nigeria; Brazil; Bangladesh; Russia; Ethiopia; Mexico; Japan; "
   "Egypt; Philippines; DR Congo|Democratic Republic of the Congo|DRC|Congo; Vietnam"),
  ("cup-winners", "A country that has won the men's World Cup", "Brazil; Germany|West Germany; Italy; Argentina; France; Uruguay; England; Spain"),
  ("olympic-countries", "A country that has hosted the Olympics", f"{USA}; {UK}|England; France; Greece; Sweden; Belgium; Netherlands|Holland; Germany|West Germany; "
   "Finland; Australia; Italy; Japan; Mexico; Canada; Russia|Soviet Union|USSR; South Korea|Korea; Spain; China; Brazil; Switzerland; Norway; Austria; "
   "Yugoslavia|Bosnia|Bosnia and Herzegovina"),
  ("intl-orgs", "An international organization (e.g. UNESCO)", "United Nations|UN; NATO; World Health Organization|WHO; International Monetary Fund|IMF; World Bank; "
   "World Trade Organization|WTO; OPEC; European Union|EU; ASEAN; African Union|AU; Red Cross|Red Crescent|ICRC; UNICEF; UNESCO; Interpol; FIFA; "
   "International Olympic Committee|IOC; OECD; Amnesty International|Amnesty; Greenpeace; Doctors Without Borders|MSF|Medecins Sans Frontieres; G7; G20; BRICS; "
   "Commonwealth|Commonwealth of Nations; Arab League; Organization of American States|OAS; Mercosur; USMCA|NAFTA; Quad; AUKUS; CERN; European Space Agency|ESA; "
   "IAEA; WWF|World Wildlife Fund; Oxfam; Save the Children; Salvation Army; International Criminal Court|ICC; International Court of Justice|ICJ; "
   "World Economic Forum|WEF|Davos; Council of Europe; OSCE; Gulf Cooperation Council|GCC; Warsaw Pact; League of Nations; European Central Bank|ECB; "
   "Bank for International Settlements|BIS; UNHCR; World Food Programme|WFP; FAO; ILO; Habitat for Humanity; Rotary|Rotary International; Lions Club|Lions; "
   "Scouts|Boy Scouts|Girl Scouts|Girl Guides; YMCA; Human Rights Watch; Transparency International; Wikimedia; Gates Foundation; Peace Corps; UEFA; "
   "World Anti-Doping Agency|WADA; ISO; Universal Postal Union|UPU; International Space Station|ISS; Shanghai Cooperation Organisation|SCO; APEC; Pacific Islands Forum; "
   "Caricom; ECOWAS; Andean Community; Nordic Council; Benelux; Francophonie; Commonwealth Games Federation; World Scout Movement"),
  ("un-bodies", "A United Nations agency or body", "World Health Organization|WHO; UNICEF; UNESCO; UNHCR|Refugee Agency; Food and Agriculture Organization|FAO; "
   "International Labour Organization|ILO; International Monetary Fund|IMF; World Bank; World Food Programme|WFP; International Atomic Energy Agency|IAEA; "
   "ICAO; International Maritime Organization|IMO; International Telecommunication Union|ITU; Universal Postal Union|UPU; WIPO; World Meteorological Organization|WMO; "
   "UNDP; UN Environment Programme|UNEP; UNFPA; UN Women; UNAIDS; UNRWA; UN-Habitat; UNCTAD; UNIDO; IFAD; UN Tourism|UNWTO; International Court of Justice|ICJ|World Court; "
   "Security Council|UN Security Council; General Assembly; Secretariat; Economic and Social Council|ECOSOC; Trusteeship Council; Human Rights Council; "
   "Peacekeepers|Peacekeeping|Blue Helmets; Secretary-General; UNIFIL; OHCHR; UNODC; UN University; WTO"),
  ("world-leaders", "A famous world leader from history (last name)", "Winston Churchill|Churchill; Mahatma Gandhi|Gandhi|Indira Gandhi; Nelson Mandela|Mandela; "
   "Napoleon|Napoleon Bonaparte|Bonaparte; Joseph Stalin|Stalin; Vladimir Lenin|Lenin; Mao Zedong|Mao|Mao Tse-tung; Charles de Gaulle|de Gaulle; Margaret Thatcher|Thatcher; "
   "Angela Merkel|Merkel; Fidel Castro|Castro; Che Guevara|Guevara|Che; Otto von Bismarck|Bismarck; Julius Caesar|Caesar; Alexander the Great|Alexander; "
   "Cleopatra; Queen Victoria|Victoria; Elizabeth I|Elizabeth II|Queen Elizabeth|Elizabeth; Catherine the Great|Catherine; Peter the Great|Peter; Genghis Khan|Genghis; "
   "Kublai Khan|Kublai; Charlemagne; Mikhail Gorbachev|Gorbachev; Boris Yeltsin|Yeltsin; Nikita Khrushchev|Khrushchev; Deng Xiaoping|Deng; Chiang Kai-shek|Chiang; "
   "Sun Yat-sen; Jawaharlal Nehru|Nehru; Ho Chi Minh; Kim Il-sung; Hirohito; Emperor Meiji|Meiji; Mustafa Kemal Ataturk|Ataturk|Atatürk; Gamal Abdel Nasser|Nasser; "
   "Anwar Sadat|Sadat; Golda Meir|Meir; David Ben-Gurion|Ben-Gurion; Yitzhak Rabin|Rabin; Simon Bolivar|Simón Bolívar|Bolivar; Juan Peron|Perón|Peron|Eva Peron|Evita; "
   "Benito Juarez|Juarez|Juárez; Pierre Trudeau|Justin Trudeau|Trudeau; John A. Macdonald|Macdonald; Tony Blair|Blair; Clement Attlee|Attlee; Benjamin Disraeli|Disraeli; "
   "William Gladstone|Gladstone; Lech Walesa|Walesa|Wałęsa; Vaclav Havel|Havel; Josip Broz Tito|Tito; Konrad Adenauer|Adenauer; Helmut Kohl|Kohl; Willy Brandt|Brandt; "
   "Francois Mitterrand|Mitterrand; Jacques Chirac|Chirac; Emmanuel Macron|Macron; Haile Selassie|Selassie; Kwame Nkrumah|Nkrumah; Jomo Kenyatta|Kenyatta; "
   "Julius Nyerere|Nyerere; Patrice Lumumba|Lumumba; Lee Kuan Yew; Ferdinand Marcos|Marcos; Sukarno; Indira; Benazir Bhutto|Bhutto; Muhammad Ali Jinnah|Jinnah; "
   "Ayatollah Khomeini|Khomeini; Saddam Hussein|Saddam|Hussein; Muammar Gaddafi|Gaddafi|Qaddafi; Hugo Chavez|Chávez|Chavez; Augusto Pinochet|Pinochet; Salvador Allende|Allende; "
   "Francisco Franco|Franco; Benito Mussolini|Mussolini; Adolf Hitler|Hitler; Hammurabi; Ramses II|Ramses|Ramesses; Tutankhamun|King Tut|Tut; Pericles; Augustus; Constantine; "
   "Justinian; Suleiman the Magnificent|Suleiman; Akbar; Ashoka; Shaka Zulu|Shaka; Montezuma|Moctezuma; Atahualpa; Pachacuti; Tokugawa Ieyasu|Tokugawa; Toussaint Louverture; "
   "Garibaldi|Giuseppe Garibaldi; Cavour; Metternich; Louis XIV|Sun King; Henry VIII; Richard the Lionheart; William the Conqueror; Robert the Bruce; Simon de Montfort; "
   "Xi Jinping|Xi; Vladimir Putin|Putin; Zelensky|Volodymyr Zelensky|Zelenskyy; Narendra Modi|Modi; Shinzo Abe|Abe; Jacinda Ardern|Ardern; Gough Whitlam|Whitlam; Bob Hawke|Hawke"),
  ("india-languages", "A language spoken in India", "Hindi; Bengali|Bangla; Telugu; Marathi; Tamil; Urdu; Gujarati; Kannada; Odia|Oriya; Malayalam; Punjabi; Assamese; "
   "Maithili; Santali; Kashmiri; Nepali; Sindhi; Konkani; Dogri; Manipuri|Meitei; Bodo; Sanskrit; English; Bhojpuri; Rajasthani; Tulu; Haryanvi; Chhattisgarhi; "
   "Magahi; Khasi; Mizo; Garo; Gondi; Bhili; Kodava; Ladakhi; Tibetan; Lepcha; Sikkimese; Hindustani"),
  ("japan-cities", "A city in Japan", "Tokyo; Osaka; Kyoto; Yokohama; Nagoya; Sapporo; Kobe; Fukuoka; Hiroshima; Nagasaki; Sendai; Kawasaki; Saitama; Chiba; "
   "Kitakyushu; Nara; Kanazawa; Okinawa|Naha; Niigata; Hamamatsu; Kumamoto; Okayama; Shizuoka; Kagoshima; Matsuyama; Utsunomiya; Kagawa|Takamatsu; Hakodate; Nikko; "
   "Kamakura; Hakone; Himeji; Gifu; Nagano; Toyota; Kurashiki; Matsumoto; Takayama; Kochi; Tokushima; Oita; Miyazaki; Akita; Aomori; Morioka; Yamagata; Fukushima; "
   "Mito; Maebashi; Kofu; Tsu; Otsu; Wakayama; Tottori; Matsue; Yamaguchi; Saga; Shimonoseki; Beppu; Ise; Kawagoe; Funabashi; Sakai; Amagasaki; Nishinomiya; Ibaraki; "
   "Hachioji; Machida; Fujisawa; Yokosuka; Atami; Odawara; Kushiro; Asahikawa; Otaru; Obihiro; Hirosaki; Iwaki; Koriyama; Takasaki; Kashiwa; Narita; Urayasu; "
   "Shinjuku; Shibuya; Ginza; Akihabara; Harajuku; Roppongi; Asakusa; Ikebukuro; Ueno; Odaiba; Gion; Dotonbori; Namba; Umeda; Ishigaki; Miyajima; Toyama; Fukui; Ehime"),
  ("italy-cities", "A city in Italy", "Rome|Roma; Milan|Milano; Naples|Napoli; Turin|Torino; Florence|Firenze; Venice|Venezia; Bologna; Genoa|Genova; Palermo; "
   "Verona; Pisa; Siena; Bari; Catania; Messina; Trieste; Padua|Padova; Parma; Modena; Brescia; Bergamo; Perugia; Assisi; Lucca; Ravenna; Rimini; Ancona; "
   "Pescara; Salerno; Sorrento; Amalfi; Positano; Capri; Pompeii; Cagliari; Sassari; Syracuse|Siracusa; Taormina; Agrigento; Lecce; Taranto; Brindisi; Reggio Calabria|Reggio; "
   "Cosenza; Matera; Potenza; Como; Monza; Varese; Cremona; Mantua|Mantova; Ferrara; Piacenza; Reggio Emilia; Vicenza; Treviso; Udine; Bolzano; Trento; Aosta; "
   "Livorno; Arezzo; San Gimignano; Cortina|Cortina d'Ampezzo; Portofino; Cinque Terre; La Spezia; Sanremo; Bellagio; Orvieto; Spoleto; L'Aquila; Caserta; "
   "Benevento; Foggia; Trapani; Marsala; Ragusa; Noto; Cefalu|Cefalù; Alghero; Olbia; Viterbo; Latina; Frosinone; Tivoli; Ostia; Ischia; Novara; Asti; Alba; Cuneo"),
  ("spain-portugal-cities", "A city in Spain or Portugal", "Madrid; Barcelona; Valencia; Seville|Sevilla; Zaragoza; Malaga|Málaga; Murcia; Palma|Palma de Mallorca; "
   "Bilbao; Alicante; Cordoba|Córdoba; Valladolid; Vigo; Gijon|Gijón; Granada; A Coruna|La Coruna|Corunna; Vitoria; San Sebastian|Donostia; Santander; Pamplona; "
   "Salamanca; Toledo; Segovia; Avila|Ávila; Burgos; Leon|León; Oviedo; Santiago de Compostela|Santiago; Cadiz|Cádiz; Jerez; Marbella; Ibiza; Tenerife; "
   "Las Palmas; Almeria|Almería; Huelva; Jaen|Jaén; Badajoz; Caceres|Cáceres; Merida|Mérida; Tarragona; Girona; Lleida; Castellon; Benidorm; Cartagena; Ronda; "
   "Cuenca; Teruel; Logrono; Albacete; Ciudad Real; Lugo; Ourense; Pontevedra; Elche; Torremolinos; Sitges; Figueres; Lisbon|Lisboa; Porto|Oporto; Braga; Coimbra; "
   "Faro; Funchal; Aveiro; Evora|Évora; Sintra; Cascais; Guimaraes|Guimarães; Setubal; Lagos; Albufeira; Viseu; Leiria; Ponta Delgada; Nazare|Nazaré; Fatima|Fátima; Estoril"),
  ("germany-cities", "A city in Germany", "Berlin; Hamburg; Munich|München; Cologne|Köln|Koln; Frankfurt; Stuttgart; Dusseldorf|Düsseldorf; Leipzig; Dortmund; Essen; "
   "Bremen; Dresden; Hanover|Hannover; Nuremberg|Nürnberg; Duisburg; Bochum; Wuppertal; Bielefeld; Bonn; Munster|Münster; Karlsruhe; Mannheim; Augsburg; "
   "Wiesbaden; Gelsenkirchen; Monchengladbach|Mönchengladbach; Braunschweig|Brunswick; Kiel; Chemnitz; Aachen; Halle; Magdeburg; Freiburg; Krefeld; Lubeck|Lübeck; "
   "Mainz; Erfurt; Rostock; Kassel; Potsdam; Saarbrucken|Saarbrücken; Heidelberg; Regensburg; Wurzburg|Würzburg; Ulm; Ingolstadt; Wolfsburg; Gottingen|Göttingen; "
   "Trier; Jena; Weimar; Bamberg; Passau; Rothenburg; Baden-Baden; Garmisch|Garmisch-Partenkirchen; Konstanz; Lindau; Fussen|Füssen; Oberammergau; Koblenz; "
   "Darmstadt; Offenbach; Hagen; Hamm; Leverkusen; Oldenburg; Osnabruck|Osnabrück; Paderborn; Bremerhaven; Schwerin; Wismar; Stralsund; Greifswald; Cottbus; "
   "Gorlitz|Görlitz; Zwickau; Plauen; Bayreuth; Erlangen; Furth|Fürth; Pforzheim; Reutlingen; Tubingen|Tübingen; Heilbronn; Sindelfingen; Herzogenaurach; Wittenberg; "
   "Eisenach; Gotha; Hildesheim; Goslar; Celle; Luneburg|Lüneburg; Flensburg; Sylt; Dachau; Berchtesgaden; Kaiserslautern; Ludwigshafen; Speyer; Worms; Siegen"),
  ("india-cities", "A city in India", "Mumbai|Bombay; Delhi|New Delhi; Bangalore|Bengaluru; Hyderabad; Chennai|Madras; Kolkata|Calcutta; Ahmedabad; Pune|Poona; Jaipur; "
   "Surat; Lucknow; Kanpur; Nagpur; Indore; Bhopal; Patna; Vadodara|Baroda; Ludhiana; Agra; Nashik; Varanasi|Benares|Banaras; Srinagar; Amritsar; Chandigarh; "
   "Kochi|Cochin; Thiruvananthapuram|Trivandrum; Goa|Panaji; Mysore|Mysuru; Coimbatore; Madurai; Visakhapatnam|Vizag; Vijayawada; Guwahati; Shillong; Darjeeling; "
   "Udaipur; Jodhpur; Jaisalmer; Pushkar; Ajmer; Rishikesh; Haridwar; Dehradun; Shimla; Manali; Leh; Gurgaon|Gurugram; Noida; Ghaziabad; Faridabad; Meerut; Allahabad|Prayagraj; "
   "Gwalior; Jabalpur; Raipur; Ranchi; Jamshedpur; Bhubaneswar; Cuttack; Puri; Rajkot; Aurangabad; Kolhapur; Solapur; Thane; Navi Mumbai; Mangalore|Mangaluru; "
   "Hubli; Belgaum|Belagavi; Pondicherry|Puducherry; Tirupati; Warangal; Guntur; Nellore; Kozhikode|Calicut; Thrissur; Siliguri; Asansol; Durgapur; Imphal; Aizawl; "
   "Agartala; Kohima; Itanagar; Gangtok; Port Blair; Jammu; Bikaner; Kota; Ujjain; Mathura; Vrindavan; Bodh Gaya|Bodhgaya; Gaya; Khajuraho; Hampi; Ooty; Munnar; Alleppey|Alappuzha"),
  ("mexico-cities", "A city in Mexico", "Mexico City|CDMX|Ciudad de Mexico; Guadalajara; Monterrey; Puebla; Tijuana; Leon|León; Juarez|Ciudad Juárez|Ciudad Juarez; "
   "Cancun|Cancún; Merida|Mérida; Acapulco; Oaxaca; Veracruz; Queretaro|Querétaro; San Luis Potosi; Aguascalientes; Chihuahua; Hermosillo; Mexicali; Culiacan|Culiacán; "
   "Mazatlan|Mazatlán; Puerto Vallarta|Vallarta; Cabo San Lucas|Cabo|Los Cabos; San Jose del Cabo; La Paz; Ensenada; Rosarito; Tulum; Playa del Carmen; Cozumel; "
   "Campeche; Chetumal; Villahermosa; Tuxtla Gutierrez; San Cristobal de las Casas|San Cristobal; Morelia; Toluca; Cuernavaca; Pachuca; Tlaxcala; Zacatecas; Durango; "
   "Saltillo; Torreon|Torreón; Nuevo Laredo; Reynosa; Matamoros; Tampico; Xalapa|Jalapa; Guanajuato; San Miguel de Allende|San Miguel; Taxco; Ixtapa; Zihuatanejo; "
   "Manzanillo; Colima; Tepic; Sayulita; Huatulco; Puerto Escondido; Valladolid; Izamal; Isla Mujeres; Holbox; Bacalar; Celaya; Irapuato; Uruapan; Tlaquepaque; "
   "Zapopan; Tonala; Ecatepec; Nezahualcoyotl; Naucalpan; Ciudad Obregon; Los Mochis; Guaymas; Nogales; Piedras Negras; Ciudad Victoria; Teotihuacan; Chichen Itza"),
  ("brazil-cities", "A city in Brazil", "Sao Paulo|São Paulo; Rio de Janeiro|Rio; Brasilia|Brasília; Salvador; Fortaleza; Belo Horizonte; Manaus; Curitiba; Recife; "
   "Porto Alegre; Belem|Belém; Goiania|Goiânia; Guarulhos; Campinas; Sao Luis|São Luís; Maceio|Maceió; Natal; Teresina; Joao Pessoa|João Pessoa; Florianopolis|Florianópolis; "
   "Santos; Niteroi|Niterói; Vitoria|Vitória; Cuiaba|Cuiabá; Campo Grande; Aracaju; Porto Velho; Macapa; Boa Vista; Rio Branco; Palmas; Juiz de Fora; Londrina; "
   "Joinville; Ribeirao Preto; Uberlandia; Sorocaba; Santo Andre; Sao Bernardo do Campo|Sao Bernardo; Osasco; Feira de Santana; Caxias do Sul; Pelotas; Blumenau; "
   "Foz do Iguacu|Foz do Iguaçu|Iguazu; Paraty; Petropolis|Petrópolis; Ouro Preto; Buzios|Búzios; Olinda; Porto Seguro; Ilheus; Jericoacoara; Fernando de Noronha; "
   "Gramado; Maringa; Cascavel; Anapolis; Montes Claros; Campos; Volta Redonda; Itajai; Balneario Camboriu; Mossoro; Campina Grande; Caruaru; Petrolina; Juazeiro; Santarem"),
  ("uk-ireland-cities", "A city or town in the UK or Ireland", "London; Manchester; Birmingham; Liverpool; Leeds; Sheffield; Bristol; Newcastle; Nottingham; Leicester; "
   "Southampton; Portsmouth; Brighton; Oxford; Cambridge; York; Bath; Canterbury; Exeter; Plymouth; Norwich; Coventry; Wolverhampton; Stoke|Stoke-on-Trent; Derby; "
   "Hull|Kingston upon Hull; Bradford; Sunderland; Middlesbrough; Durham; Carlisle; Lancaster; Preston; Blackpool; Bolton; Wigan; Stockport; Chester; Reading; "
   "Milton Keynes; Luton; Watford; Ipswich; Colchester; Chelmsford; Southend; Dover; Salisbury; Winchester; Bournemouth; Swindon; Gloucester; Cheltenham; Worcester; "
   "Hereford; Lincoln; Peterborough; Northampton; Stratford-upon-Avon|Stratford; Windsor; Eton; Wembley; Edinburgh; Glasgow; Aberdeen; Dundee; Inverness; Stirling; "
   "Perth; St Andrews|Saint Andrews; Cardiff; Swansea; Newport; Bangor; Wrexham; Belfast; Derry|Londonderry; Armagh; Lisburn; Newry; Dublin; Cork; Galway; Limerick; "
   "Waterford; Kilkenny; Killarney; Sligo; Drogheda; Dundalk; Wexford; Athlone; Tralee; Ennis; Kinsale; Doolin; Dingle; Huddersfield; Halifax; Burnley; Blackburn; "
   "Oldham; Rochdale; Salford; Warrington; St Helens; Southport; Doncaster; Rotherham; Barnsley; Wakefield; Harrogate; Scarborough; Whitby; Gateshead; Telford; Shrewsbury; Torquay; Truro; Penzance; St Ives"),
  ("china-cities", "A city in China", "Beijing|Peking; Shanghai; Guangzhou|Canton; Shenzhen; Chongqing; Tianjin; Chengdu; Wuhan; Xi'an|Xian; Hangzhou; Nanjing|Nanking; "
   "Shenyang; Harbin; Suzhou; Qingdao|Tsingtao; Dalian; Xiamen|Amoy; Kunming; Changsha; Zhengzhou; Jinan; Hefei; Fuzhou; Nanchang; Nanning; Guiyang; Lanzhou; "
   "Urumqi; Lhasa; Hohhot; Taiyuan; Shijiazhuang; Changchun; Ningbo; Wuxi; Dongguan; Foshan; Zhuhai; Sanya; Haikou; Guilin; Yangshuo; Lijiang; Dali; Datong; "
   "Luoyang; Kaifeng; Pingyao; Zhangjiajie; Kashgar; Dunhuang; Xining; Yinchuan; Hong Kong; Macau|Macao; Wenzhou; Yiwu; Shantou; Tangshan; Baotou; Anshan; Jilin; "
   "Yantai; Weihai; Zibo; Linyi; Xuzhou; Changzhou; Nantong; Yangzhou; Shaoxing; Jiaxing; Huzhou; Taizhou; Quanzhou; Zhangzhou; Ganzhou; Jingdezhen; Yichang; "
   "Xiangyang; Mianyang; Leshan; Emeishan; Zigong; Luzhou; Yibin; Zunyi; Qufu; Tai'an; Chengde; Qinhuangdao; Beidaihe; Mudanjiang; Daqing; Qiqihar; Hulunbuir"),
  ("france-cities", "A city or town in France", "Paris; Marseille|Marseilles; Lyon|Lyons; Toulouse; Nice; Nantes; Strasbourg; Montpellier; Bordeaux; Lille; Rennes; Reims; "
   "Le Havre; Saint-Etienne|Saint-Étienne; Toulon; Grenoble; Dijon; Angers; Nimes|Nîmes; Villeurbanne; Clermont-Ferrand; Le Mans; Aix-en-Provence|Aix; Brest; "
   "Tours; Amiens; Limoges; Annecy; Perpignan; Metz; Besancon|Besançon; Orleans|Orléans; Rouen; Mulhouse; Caen; Nancy; Avignon; Arles; Cannes; Antibes; "
   "Saint-Tropez; Monaco; Menton; Biarritz; Bayonne; Pau; Lourdes; Carcassonne; Albi; Cahors; La Rochelle; Poitiers; Cognac; Chartres; Versailles; Fontainebleau; "
   "Giverny; Calais; Dunkirk|Dunkerque; Boulogne; Deauville; Honfleur; Mont-Saint-Michel; Saint-Malo; Quimper; Vannes; Lorient; Colmar; Chamonix; Courchevel; "
   "Megeve; Val d'Isere; Vichy; Troyes; Epernay|Épernay; Beaune; Chablis; Macon|Mâcon; Valence; Montelimar; Orange; Gap; Ajaccio; Bastia; Calvi; Bonifacio; "
   "Sete; Narbonne; Beziers; Agen; Angouleme; Niort; Saintes; Laval; Cherbourg; Bayeux; Lisieux; Evian; Grasse; Saint-Paul-de-Vence; Eze; Vence; Hyeres; Frejus; Sedan"),
]
