"""FACTORY METHOD pattern.

The caller asks a factory for a resource and receives a Resource.
It never names ComputeNode or MobileGear directly, so adding a new
product only means adding a new factory subclass.

    ResourceFactory
        +-- ComputeFactory -> ComputeNode (GPU / IoT)
        +-- MobileFactory  -> MobileGear  (VR / locker)
"""


class Resource:
    def __init__(self, resource_id, name, category):
        self.id = resource_id
        self.name = name
        self.category = category  # Compute | Mobile
        self.available = True
        self.in_maintenance = False

    def is_available(self):
        return self.available and not self.in_maintenance

    def use(self):
        raise NotImplementedError

    def release(self):
        if not self.in_maintenance:
            self.available = True


class ComputeNode(Resource):
    def __init__(self, resource_id, name, specs):
        super().__init__(resource_id, name, "Compute")
        self.specs = specs
        self.temperature = 42
        self.overheat_minutes = 0
        self.ssh_access = None

    def use(self):
        self.available = False
        self.temperature = 62
        self.overheat_minutes = 0
        self.ssh_access = "ssh student@node-%s.smartdevlab.edu" % self.id
        return "Container started on %s (%s)" % (self.name, self.ssh_access)

    def release(self):
        super().release()
        self.temperature = 40
        self.overheat_minutes = 0
        self.ssh_access = None


class MobileGear(Resource):
    def __init__(self, resource_id, name, locker_id):
        super().__init__(resource_id, name, "Mobile")
        self.locker_id = locker_id
        self.locker_locked = True

    def use(self):
        self.available = False
        self.locker_locked = False
        return "Locker %s unlocked for %s." % (self.locker_id, self.name)

    def release(self):
        super().release()
        self.locker_locked = True


class ResourceFactory:
    def create_resource(self, config):
        raise NotImplementedError


class ComputeFactory(ResourceFactory):
    def create_resource(self, config):
        return ComputeNode(
            config["id"],
            config["name"],
            config.get("specs") or "GPU RTX 4090 | 64GB RAM",
        )


class MobileFactory(ResourceFactory):
    def create_resource(self, config):
        return MobileGear(
            config["id"],
            config["name"],
            config.get("locker_id") or "LOCKER-%s" % config["id"],
        )
