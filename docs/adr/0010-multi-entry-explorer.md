# The Explorer models independently opened paths and files as entries

The Explorer contains equal, independently opened entries rather than one mutable workspace root: individual File Entries are displayed above Directory paths. A Directory can only be opened or closed, while its contained Folders retain their existing file-system mutations. This makes opening several writing contexts and OS-launched Markdown files coherent without conflating closing a displayed path with deleting filesystem data.
