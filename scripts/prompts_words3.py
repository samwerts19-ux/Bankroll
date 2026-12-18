# Batch 3: compound-word prompts. Format: answers ";" aliases "|".
# Lists started from content/words.txt and were trimmed by hand; common two-word
# compounds (e.g. "fire alarm") are accepted too, since rejecting a fair answer is worse.

def words(s):
    return '; '.join(w.strip() for w in s.split() if w.strip()).replace('_', ' ')

PROMPTS = [
  ("w-sun", "A word that can follow 'sun' (e.g. flower)", words(
    "bath beam belt block bonnet burn burst cream deck dial dog down dress fish flower glasses|glass hat lamp light rise roof room screen set shade "
    "shine spot stone stroke tan trap ray dried porch")),
  ("w-fire", "A word that can follow 'fire' (e.g. truck)", words(
    "arm ball bird board boat bomb box brand break brick bug cracker damp dog drake fight fighter fly guard house light lighter man place plug power "
    "proof side stone storm trap truck wall water wood work|works worm pit alarm engine escape hydrant station drill extinguisher ant pit starter")),
  ("w-water", "A word that can follow 'water' (e.g. melon)", words(
    "bed bird board buck color course craft cress fall|falls fowl front hole lily line log mark melon mill proof park shed slide spout tight way "
    "wheel gun bottle fountain heater polo ski balloon tower table main pipe cooler")),
  ("w-book", "A word that can follow 'book' (e.g. worm)", words(
    "binder case club end keeper let mark marker mobile plate rack rest seller shelf shop stand store worm bag report fair cover cart nook light")),
  ("w-head", "A word that can follow 'head' (e.g. phone)", words(
    "ache band board case cheese count dress gear hunter lamp land light line liner lock long master phone|phones piece quarter rest room set stand "
    "stone strong way wind word start butt lice shot stall")),
  ("w-back", "A word that can follow 'back' (e.g. pack)", words(
    "ache bone board drop fire ground hand lash light log pack pedal rest seat side slide space spin stage stairs stroke talk track yard bend door "
    "flip field story water fire hoe gammon lot order up")),
  ("w-snow", "A word that can follow 'snow' (e.g. flake)", words(
    "ball bank belt bird blower board cap drift drop fall field flake man mobile plow shoe slide storm suit angel cone globe day pea fort")),
  ("w-air", "A word that can follow 'air' (e.g. port)", words(
    "bag base boat borne brush bus craft drop fare field flow foil head lift line liner lock mail man plane play port power ship show space strip "
    "time wave way bed horn gun pod fryer conditioner|conditioning freshener guitar hockey kiss strike traffic")),
  ("w-ball", "A word that can come before 'ball' (e.g. foot)", words(
    "base basket black butter cannon corn eye fast fire foot gum hair hand hard high kick meat moth odd paint pin puff punch screw snow soft sour "
    "spit volley dodge golf tennis beach cotton disco crystal cheese fur curve low rice eight net track goof dirt button bean tether racket "
    "medicine wrecking bowling pool dust cue birdie")),
  ("w-house", "A word that can come before 'house' (e.g. green)", words(
    "back bath bird boat brew bug bunk club coffee court dog doll farm fire glass green guard guest hen hot ice light mad nut out pent play power "
    "road round school smoke state steak store summer tea town ware wash wheel work tree fun ranch frat beach full open white opera haunted "
    "boarding pump slaughter custom alms pilot")),
  ("w-board", "A word that can come before 'board' (e.g. skate)", words(
    "back bill black card chalk checker chess chip clip cup dart dash floor foot hard head key lap over paddle score side sign skate snow sound "
    "story surf switch white cheese bread mother bulletin cutting ironing diving spring cork base box star sea shuffle peg plaster particle "
    "paper free wash leader message dart boogie vision mood draft")),
  ("w-fish", "A word that can come before 'fish' (e.g. star)", words(
    "angel cat cod cray cuttle dog file flat gold jelly lion monk moon parrot puffer sail saw shell silver star sword blow blue butter sun trigger "
    "zebra clown flying bone box rock white cow devil frog globe goose lung needle pipe ribbon scorpion stone surgeon toad trunk wolf dragon "
    "beta|betta koi tuna sword")),
  ("w-light", "A word that can come before 'light' (e.g. flash)", words(
    "candle day flash flood foot head high lime moon night pen search side sky spot star stop street sun tail torch black fan gas back porch "
    "tea traffic strobe fog brake dome desk ring neon bud")),
  ("w-fly", "A word that can come before 'fly' (e.g. dragon)", words(
    "butter dragon fire horse house may sand saw stone gad fruit crane black green white damsel deer bot shoo dry fire caddis stone")),
  ("w-berry", "A word that can come before 'berry' (e.g. blue)", words(
    "blue black straw rasp goose elder cran huckle logan mul boysen dew bar bay choke cloud snow salmon service ink poke bane goji acai|açaí "
    "lingon cow june wine tay bil hack mar")),
  ("w-room", "A word that can come before 'room' (e.g. bath)", words(
    "back ball bar bath bed board class cloak club court dark dining green guest head home living mush play pool rest show sick sun state store "
    "tea ward wash work chat war panic throne locker mail family laundry waiting engine powder rec rumpus dressing break storage escape "
    "emergency control game music living sitting drawing")),
  ("w-stone", "A word that can come before 'stone' (e.g. key)", words(
    "blood brim cobble corner curb flag gall gem grave hail head hearth key lime lode mile moon sand soap tomb touch whet birth kidney rhine cap "
    "step sun flint brown field free mill grind rolling stepping")),
  ("w-cake", "A word that can come before 'cake' (e.g. cup)", words(
    "cheese coffee cup fish fruit griddle hot oat pan pound short tea sponge carrot angel crab rice lava layer birthday wedding bundt sheet "
    "funnel johnny pat ice_cream upside-down|upside_down chocolate marble yellow")),
]
