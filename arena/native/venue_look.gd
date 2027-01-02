extends RefCounted
## Native-only art direction. The browser palette and UI are deliberately separate.
const LOOKS = {
	"pallet":{"floor":"71817b","ground":"647654","key":"fff0d8","rim":"c1dfef","fog":"aabdb7","density":0.0018,"rough":"warm limestone / grass / dirt","atmosphere":"pollen"},
	"viridian":{"floor":"4b6157","ground":"344834","key":"f6e6b9","rim":"a4cfbb","fog":"526f63","density":0.005,"rough":"moss / bark / forest soil","atmosphere":"pollen"},
	"moon":{"floor":"424b56","ground":"3d4148","key":"f3e5ce","rim":"9ebee5","fog":"283845","density":0.004,"rough":"slate / mineral seams / honed stone","atmosphere":"dust"},
	"cerulean":{"floor":"52736f","ground":"918573","key":"fff0d5","rim":"b3dfed","fog":"a2c4c9","density":0.0025,"rough":"sandstone / water / worn timber","atmosphere":"mist"},
	"lavender":{"floor":"615762","ground":"55505c","key":"f5d6bb","rim":"bcb2e0","fog":"65576f","density":0.004,"rough":"aged masonry / slate / earth","atmosphere":"mist"},
	"seafoam":{"floor":"78969c","ground":"a1b6bc","key":"e8f1ee","rim":"b0dfef","fog":"88abbc","density":0.003,"rough":"fractured ice / snow / wet stone","atmosphere":"snow"},
	"cinnabar":{"floor":"50494a","ground":"49413b","key":"ffd7ac","rim":"b8bdd5","fog":"68504b","density":0.004,"rough":"basalt / cooling lava / volcanic sand","atmosphere":"embers"},
	"indigo":{"floor":"586474","ground":"5d6570","key":"ffe8cb","rim":"b9cde9","fog":"8894ab","density":0.002,"rough":"granite / brushed brass / masonry","atmosphere":"dust"}
}
static func get_look(id: String) -> Dictionary: return LOOKS.get(id,LOOKS.pallet)
