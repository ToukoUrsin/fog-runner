import os, sys

# the pipeline modules import each other by plain name (they run from pipeline/)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
