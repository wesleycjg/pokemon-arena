extends SceneTree
var failures=0
var checks=0
func check(ok: bool,message: String):
 checks+=1
 if not ok:failures+=1;push_error(message)
func _initialize():call_deferred('run')
func run():
 var fx=load('res://effects.gd').new();root.add_child(fx);fx.set_process(false)
 for direction in [-1,1]:
  for duration in [450,750,2500]:
   var origin=Vector3(-4*direction,2,0);var target=Vector3(3*direction,2,0)
   var profile={'family':'impact','color':'ffe2a6'}
   fx.begin('Gentle Slap',origin,target,profile,false,duration)
   var hand=fx.slap_hand
   check(is_instance_valid(hand),'Slap creates its hand')
   fx.seek_attack(0.1,duration)
   check(not hand.visible,'No premature hand at windup')
   fx.seek_attack(0.48,duration)
   check(hand.visible and is_equal_approx(hand.position.x,target.x),'Palm reaches collision plane at impact from either side')
   check(hand.skin.albedo_color.a>0.8,'Hand remains readable at impact')
   fx.seek_attack(0.8,duration)
   check(not hand.visible,'Hand disappears after follow-through')
   fx.begin('Gentle Slap',origin,target,profile,false,duration)
   check(fx.slap_hand==hand and not hand.visible,'Cached replay resets hand')
   fx.seek_attack(0.48,duration)
   check(hand.visible,'Cached replay animates again')
   fx.begin('Gentle Slap',origin,target,profile,true,duration)
   check(fx.slap_hand==null,'Reduced motion keeps the existing simple impact cue')
 fx.begin('Headbutt',Vector3.LEFT,Vector3.RIGHT,{'family':'impact'},false)
 check(fx.slap_hand==null,'Other contact moves retain their effects')
 print('NATIVE_SLAP_TEST_OK checks=',checks,' failures=',failures)
 fx.free();quit(1 if failures else 0)
