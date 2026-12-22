# SmartDevLab - Diagrammes de classe des 4 patterns

Diagrammes UML construits **a partir du code JavaScript** du dossier `site/js/`
(fichiers `patterns/*.js` et `models/users.js`).

## Legende UML

| Notation | Sens |
|---|---|
| `A <\|-- B` | B herite de A (generalisation) |
| `A o-- B` | A agrege B (B peut exister sans A) |
| `A --> B` | association (A connait B) |
| `A ..> B` | dependance (A utilise B ponctuellement) |

---

## 1. State - `patterns/state.js`

`Reservation` est le **contexte** : il garde un objet `state` et lui delegue
`process()` et `cancel()`. Chaque etat concret decide du comportement et de la
transition suivante, ce qui supprime les `if/else` dans le code appelant.

```mermaid
classDiagram
    direction TB

    class ReservationState {
        +string name
        +string code
        +handle(reservation) Result
        +approve(reservation) Result
        +cancel(reservation) Result
    }

    class PendingState {
        +handle(reservation) Result
        +approve(reservation) Result
        +cancel(reservation) Result
    }

    class ApprovedState {
        +handle(reservation) Result
        +cancel(reservation) Result
    }

    class RejectedState {
        +string reason
        +handle(reservation) Result
    }

    class CancelledState {
        +handle(reservation) Result
    }

    class Reservation {
        +number id
        +Student student
        +Resource resource
        +number hours
        +Array addons
        +string environmentDesc
        +number totalCost
        +ReservationState state
        +string qrCode
        +boolean active
        +boolean completed
        +setState(newState) void
        +process() Result
        +cancel() Result
    }

    ReservationState <|-- PendingState
    ReservationState <|-- ApprovedState
    ReservationState <|-- RejectedState
    ReservationState <|-- CancelledState

    Reservation --> ReservationState : state
    ReservationState ..> Reservation : handle(this)

    note for PendingState "Regles : bloque ? disponible ? quota ? puis Approved ou Rejected"
    note for ApprovedState "cancel() rembourse le quota et libere la ressource"
```

Transitions :

```
Pending --(regles OK)--> Approved --(cancel)--> Cancelled
   |
   +----(regles KO)-----> Rejected
```

---

## 2. Factory Method - `patterns/factory.js`

Le client demande `createResource(config)` a une fabrique et recoit un
`Resource`. Il ne cite jamais `ComputeNode` ni `MobileGear` : ajouter un
produit = une nouvelle classe + une nouvelle fabrique.

```mermaid
classDiagram
    direction TB

    class Resource {
        +number id
        +string name
        +string category
        +boolean available
        +boolean inMaintenance
        +isAvailable() boolean
        +use() string
        +release() void
    }

    class ComputeNode {
        +string specs
        +number temperature
        +number overheatMinutes
        +string sshAccess
        +use() string
        +release() void
    }

    class MobileGear {
        +string lockerId
        +boolean lockerLocked
        +use() string
        +release() void
    }

    class ResourceFactory {
        +createResource(config) Resource
    }

    class ComputeFactory {
        +createResource(config) ComputeNode
    }

    class MobileFactory {
        +createResource(config) MobileGear
    }

    class SmartDevLabPlatform {
        +ComputeFactory computeFactory
        +MobileFactory mobileFactory
        +createResource(type, name, detail)
        +_createResourceObject(type, name, detail)
    }

    Resource <|-- ComputeNode
    Resource <|-- MobileGear

    ResourceFactory <|-- ComputeFactory
    ResourceFactory <|-- MobileFactory

    ComputeFactory ..> ComputeNode : cree
    MobileFactory ..> MobileGear : cree

    SmartDevLabPlatform --> ResourceFactory : utilise
    SmartDevLabPlatform --> Resource : gere

    note for ResourceFactory "Le client ne connait que createResource(config)"
```

---

## 3. Observer - `patterns/observer.js`

`TemperatureMonitor` et `ResourceAvailabilityMonitor` sont les **sujets** : chacun
notifie sa liste d'observateurs sans connaitre leurs classes concretes. Chaque
observateur reagit a sa maniere au `TemperatureEvent` ou au `ResourceEvent`.

```mermaid
classDiagram
    direction TB

    class Observer {
        +update(event) void
    }

    class Subject {
        +Array observers
        +attach(observer) void
        +detach(observer) void
        +notify(event) void
    }

    class TemperatureMonitor {
        +number warningThreshold
        +number criticalThreshold
        +getLevel(temperature) string
        +setTemperature(node, temperature, overheatMinutes) TemperatureEvent
    }

    class TemperatureEvent {
        +Resource node
        +number temperature
        +number overheatMinutes
        +string level
        +string timestamp
    }

    class ResourceAvailabilityMonitor {
        +publish(resource, releasedBy, reason) ResourceEvent
    }

    class ResourceEvent {
        +Resource resource
        +string releasedBy
        +string reason
        +string timestamp
    }

    class TerminalObserver {
        +Function onLog
        +update(event) void
    }

    class TechnicianObserver {
        +Function onTechAlert
        +update(event) void
    }

    class StudentObserver {
        +Function onStudentNotice
        +update(event) void
    }

    class OverheatGuardObserver {
        +Function onAutoStop
        +update(event) void
    }

    class NotificationObserver {
        +Function onNotifyStudent
        +update(event) void
    }

    class AvailableResourceObserver {
        +Function onResourceFree
        +update(event) void
    }

    Observer <|-- TerminalObserver
    Observer <|-- TechnicianObserver
    Observer <|-- StudentObserver
    Observer <|-- OverheatGuardObserver
    Observer <|-- NotificationObserver
    Observer <|-- AvailableResourceObserver

    Subject <|-- TemperatureMonitor
    Subject <|-- ResourceAvailabilityMonitor
    TemperatureMonitor o-- "0..*" Observer : notifie
    ResourceAvailabilityMonitor o-- "0..*" Observer : notifie
    TemperatureMonitor ..> TemperatureEvent : cree
    ResourceAvailabilityMonitor ..> ResourceEvent : cree

    note for TemperatureMonitor "Seuils : 75 C = warning, 85 C = critical"
    note for OverheatGuardObserver "Auto-stop si critical et plus de 5 min"
    note for NotificationObserver "Notifie l'etudiant qui a reserve la session (cloche)"
    note for AvailableResourceObserver "Materiel libere : notifie TOUS les etudiants"
``````

---

## 4. Decorator - `patterns/decorator.js`

`ComputeEnvironment` est l'objet de base (1h/h). Chaque decorateur enveloppe un
autre environnement et ajoute sa description et son cout **a l'execution** :
pas une sous-classe par combinaison.

```mermaid
classDiagram
    direction TB

    class ComputeEnvironment {
        +getDescription() string
        +getCostPerHour() number
    }

    class EnvironmentDecorator {
        +ComputeEnvironment wrappedEnv
        +getDescription() string
        +getCostPerHour() number
    }

    class PyTorchDecorator {
        +getDescription() string
        +getCostPerHour() number
    }

    class GpuBoostDecorator {
        +getDescription() string
        +getCostPerHour() number
    }

    class AutoBackupDecorator {
        +getDescription() string
        +getCostPerHour() number
    }

    ComputeEnvironment <|-- EnvironmentDecorator
    EnvironmentDecorator <|-- PyTorchDecorator
    EnvironmentDecorator <|-- GpuBoostDecorator
    EnvironmentDecorator <|-- AutoBackupDecorator

    EnvironmentDecorator o--> ComputeEnvironment : wrappedEnv

    note for ComputeEnvironment "Base Linux Container = 1h/h"
    note for PyTorchDecorator "+1h/h"
    note for GpuBoostDecorator "+2h/h"
    note for AutoBackupDecorator "+1h/h"
```

Empilement obtenu pour `pytorch gpu backup` :

```
AutoBackup( GpuBoost( PyTorch( ComputeEnvironment ) ) )  =  5 h/h
```

---

## 5. Vue d'ensemble (bonus)

Comment `SmartDevLabPlatform` relie les quatre patterns et le modele `User`.

```mermaid
classDiagram
    direction LR

    class SmartDevLabPlatform {
        +Array users
        +Array resources
        +Array reservations
        +User activeUser
        +TemperatureMonitor monitor
        +loginAs(userId)
        +reserve(resourceId, hours, addons)
        +deployCompute(reservationId)
        +setServerTemperature(nodeId, temperature, overheatMinutes)
        +cancelReservation(reservationId)
        +createResource(type, name, detail)
        +unblockAndAddQuota(studentId, hours)
    }

    class User {
        +number id
        +string name
        +string role
    }

    class Reservation {
        +number id
        +number totalCost
        +ReservationState state
        +process()
        +cancel()
    }

    class Resource {
        +number id
        +string name
        +boolean available
        +isAvailable()
        +use()
        +release()
    }

    class ResourceFactory {
        +createResource(config)
    }

    class TemperatureMonitor {
        +attach(observer)
        +setTemperature(node, temperature, overheatMinutes)
    }

    class ComputeEnvironment {
        +getDescription()
        +getCostPerHour()
    }

    User <|-- Student
    User <|-- Technician
    User <|-- Administrator

    SmartDevLabPlatform --> User : activeUser
    SmartDevLabPlatform --> Resource : ressources
    SmartDevLabPlatform --> Reservation : reservations
    SmartDevLabPlatform --> ResourceFactory : fabrique
    SmartDevLabPlatform --> TemperatureMonitor : moniteur
    SmartDevLabPlatform --> ComputeEnvironment : decorateurs
    Reservation --> Resource : reserve
    Reservation --> User : etudiant
```

---

## Fichiers

```
site/docs/class-diagrams/
├── state.mmd        source Mermaid (State)
├── factory.mmd      source Mermaid (Factory Method)
├── observer.mmd     source Mermaid (Observer)
├── decorator.mmd    source Mermaid (Decorator)
├── overview.mmd     source Mermaid (vue d'ensemble)
├── state.png/svg    images rendues
├── factory.png/svg
├── observer.png/svg
├── decorator.png/svg
└── overview.png/svg
```

Pour regenerer les images :

```powershell
npx @mermaid-js/mermaid-cli -i state.mmd -o state.png -b white -w 1600 -s 2
```
