; BP_Monkey brain. States: 0 idle, 1 wander, 2 heading to the hot pool, 3 bathing, 4 chasing, 5 fleeing (scatter from a running monkey).
; Think runs every 0.5 s as one nested if/elif chain (a statement after an if would become its False branch). Tick only animates.
(event EventBeginPlay
  (Variables|Default|SetPhase (Math|Random|RandomFloatinRange 0.0 6.28))
  (Variables|Default|SetDur (Math|Random|RandomFloatinRange 1.0 5.0))
  (Utilities|Time|SetTimerbyFunctionName :Object self :FunctionName "Think" :Time 0.5 :bLooping true)
  ; the map is loaded from a script, so the editor never bakes the nav mesh: ask the (dynamic) nav mesh to build its bounds now
  (bind nbs (Actor|GetAllActorsOfClass "/Script/NavigationSystem.NavMeshBoundsVolume"))
  (bind nb (Utilities|Array|ForEachLoop nbs)
    (:LoopBody
      (AI|Navigation|OnNavigationBoundsUpdated :self (AI|Navigation|GetNavigationSystem) :NavVolume nb))))

(event Custom|Think
  (bind st (+ (Variables|Default|GetStateTime) 0.5))
  (Variables|Default|SetStateTime st)
  (bind state (Variables|Default|GetState))
  (bind ctrl (Pawn|GetController))
  (bind move (Variables|Character|GetCharacterMovement))
  (bind me (Transformation|GetActorLocation))
  (bind bath (Variables|Default|GetBathSpot))
  (bind r (Math|Random|RandomFloat))
  (if (> st (Variables|Default|GetDur))
    (Variables|Default|SetStateTime 0.0)
    (if (== state 3)
      (Pawn|Components|CharacterMovement|SetMovementMode :self move :NewMovementMode "MOVE_Walking")
      (Transformation|SetActorLocation :NewLocation
        (+ bath
          (Math|Vector|MakeVector (select (> r 0.5) 430.0 -430.0)
            (Math|Random|RandomFloatinRange -60.0 60.0)
            40.0)))
      (Variables|Default|SetState 0)
      (Variables|Default|SetDur 2.0)
      (elif (< r 0.3)
        (bind (wp wok) (AI|Navigation|GetRandomReachablePointinRadius me 900.0))
        (AI|Navigation|SimpleMovetoLocation ctrl wp)
        (Class|CharacterMovementComponent|SetMaxWalkSpeed :self move :MaxWalkSpeed 140.0)
        (Variables|Default|SetState 1)
        (Variables|Default|SetDur (Math|Random|RandomFloatinRange 4.0 9.0))
        (elif (< r 0.55)
          (bind (bp bok) (AI|Navigation|GetRandomReachablePointinRadius bath 320.0))
          (AI|Navigation|SimpleMovetoLocation ctrl bp)
          (Class|CharacterMovementComponent|SetMaxWalkSpeed :self move :MaxWalkSpeed 170.0)
          (Variables|Default|SetState 2)
          (Variables|Default|SetDur 16.0)
          (elif (< r 0.8)
            (bind all (Actor|GetAllActorsOfClass "/Game/Gorillooms/Blueprints/BP_Monkey.BP_Monkey_C"))
            (bind (other idx) (Utilities|Array|RandomArrayItem all))
            (if (and (!= other self)
  (< (Math|Vector|Distance(Vector) me (Transformation|GetActorLocation :self other)) 2500.0))
              (Variables|Default|SetTarget other)
              (Variables|Default|SetState 4)
              (Variables|Default|SetDur (Math|Random|RandomFloatinRange 4.0 8.0))
              (Class|CharacterMovementComponent|SetMaxWalkSpeed :self move :MaxWalkSpeed 380.0)
              (else (Variables|Default|SetState 0) (Variables|Default|SetDur 3.0)))
            (else (AI|Navigation|SimpleMovetoLocation ctrl me)
              (Variables|Default|SetState 0)
              (Variables|Default|SetDur (Math|Random|RandomFloatinRange 3.0 8.0)))))))
    (elif (== state 2)
      (if (< (Math|Vector|Distance2D(Vector) me bath) 470.0)
        (bind ang (Math|Random|RandomFloatinRange 0.0 6.28))
        (bind rr (Math|Random|RandomFloatinRange 0.0 150.0))
        (AI|Navigation|SimpleMovetoLocation ctrl me)
        (Pawn|Components|CharacterMovement|SetMovementMode :self move :NewMovementMode "MOVE_Flying")
        (Components|Movement|StopMovementImmediately move)
        (Transformation|SetActorLocation :NewLocation
          (+ bath
            (Math|Vector|MakeVector (* rr (Math|Trig|Cos(Radians) ang))
              (* (* rr 0.5) (Math|Trig|Sin(Radians) ang))
              0.0)))
        (Variables|Default|SetState 3)
        (Variables|Default|SetStateTime 0.0)
        (Variables|Default|SetDur (Math|Random|RandomFloatinRange 10.0 24.0)))
      (elif (== state 4)
        (AI|Navigation|SimpleMovetoActor ctrl (Variables|Default|GetTarget))
        (elif (== state 5)
          (bind away
            (+ me
              (* (Math|Vector|Normalize (- me (Transformation|GetActorLocation :self (Variables|Default|GetTarget))))
                650.0)))
          (bind (pt ok) (AI|Navigation|GetRandomReachablePointinRadius away 250.0))
          (if ok (AI|Navigation|SimpleMovetoLocation ctrl pt))
          (elif (< state 2)
            (bind near (Actor|GetAllActorsOfClass "/Game/Gorillooms/Blueprints/BP_Monkey.BP_Monkey_C"))
            (bind el
              (Utilities|Array|ForEachLoop near)
              (:LoopBody (if (and (> (Math|Vector|VectorLengthXY (Transformation|GetVelocity :self el)) 300.0)
  (< (Math|Vector|Distance(Vector) me (Transformation|GetActorLocation :self el)) 700.0))
  (Variables|Default|SetTarget el)
  (Variables|Default|SetState 5)
  (Variables|Default|SetStateTime 0.0)
  (Variables|Default|SetDur 4.0)
  (Class|CharacterMovementComponent|SetMaxWalkSpeed :self move :MaxWalkSpeed 400.0))))))))))

(event EventTick
  (DeltaSeconds)
  (bind v (Math|Vector|VectorLengthXY (Transformation|GetVelocity)))
  (bind f (Math|Float|Min(Float) (/ v 200.0) 1.0))
  (bind t (+ (* (Utilities|Time|GetGameTimeinSeconds) (+ 5.0 (* f 9.0))) (Variables|Default|GetPhase)))
  (bind sw (* (Math|Trig|Sin(Radians) t) (* 42.0 f)))
  (bind state (Variables|Default|GetState))
  (bind goal (select (and (< f 0.15) (or (== state 3) (== state 0))) 1.0 0.0))
  (bind sit0 (Variables|Default|GetSit))
  (bind sit (+ sit0 (* (- goal sit0) (Math|Float|Min(Float) (* DeltaSeconds 3.0) 1.0))))
  (Variables|Default|SetSit sit)
  (bind bob (- (* (Math|Trig|Sin(Radians) (* t 2.0)) (* 2.5 f)) (* sit 7.0)))
  (Transformation|SetRelativeLocation :self
    (Variables|Default|GetBody)
    :NewLocation
    (Math|Vector|MakeVector 0.0 0.0 bob))
  (Transformation|SetRelativeRotation :self
    (Variables|Default|GetBody)
    :NewRotation
    (Math|Rotator|MakeRotator 0.0 (* sit 38.0) 0.0))
  (Transformation|SetRelativeRotation :self
    (Variables|Default|GetLegFL)
    :NewRotation
    (Math|Rotator|MakeRotator 0.0 (- sw (* sit 55.0)) 0.0))
  (Transformation|SetRelativeRotation :self
    (Variables|Default|GetLegFR)
    :NewRotation
    (Math|Rotator|MakeRotator 0.0 (- (- 0.0 sw) (* sit 55.0)) 0.0))
  (Transformation|SetRelativeRotation :self
    (Variables|Default|GetLegBL)
    :NewRotation
    (Math|Rotator|MakeRotator 0.0 (+ (- 0.0 sw) (* sit 70.0)) 0.0))
  (Transformation|SetRelativeRotation :self
    (Variables|Default|GetLegBR)
    :NewRotation
    (Math|Rotator|MakeRotator 0.0 (+ sw (* sit 70.0)) 0.0)))
