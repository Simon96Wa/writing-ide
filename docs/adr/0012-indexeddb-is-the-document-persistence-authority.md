# IndexedDB is the persistence authority for restorable Documents

A restorable Document's serializable metadata and its browser file handle are stored together in IndexedDB as one recoverable record behind `WorkspaceFileAccess`. Local Storage retains only derived UI state such as tabs and checked context, because it cannot store browser file handles and would otherwise become a second, failure-prone restoration authority.
