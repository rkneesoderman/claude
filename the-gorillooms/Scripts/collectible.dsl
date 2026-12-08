(event EventBeginPlay
  (Variables|Default|SetBasePos (Transformation|GetActorLocation)))

(event EventTick (DeltaSeconds)
  (bind t (+ (Variables|Default|GetAge) DeltaSeconds))
  (Variables|Default|SetAge t)
  (bind base (Variables|Default|GetBasePos))
  (Transformation|SetActorLocation :NewLocation (+ base (Math|Vector|MakeVector 0.0 0.0 (* 8.0 (Math|Trig|Sin(Radians) (* t 2.0))))))
  (Transformation|AddActorLocalRotation :DeltaRotation (Math|Rotator|MakeRotator 0.0 0.0 (* DeltaSeconds 70.0)))
  (bind pawn (Game|GetPlayerPawn 0))
  (Utilities|IsValid pawn
    (:"Is Valid"
      (if (< (Math|Vector|Distance(Vector) (Transformation|GetActorLocation :self pawn) base) (Variables|Default|GetReach))
        (Development|PrintString :InString (Variables|Default|GetMessage) :Duration 3.0)
        (Actor|DestroyActor)))
    (:"Is Not Valid")))