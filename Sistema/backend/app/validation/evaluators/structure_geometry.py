"""Legacy structure geometry on a line; projection is deliberately not clamped."""
import math
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value


def prepare_geometry(row, dist_est, parent_coords):
    sx=sanitize_value(get_row_val(row,'x') or get_row_val(row,'X'),float)
    sy=sanitize_value(get_row_val(row,'y') or get_row_val(row,'Y'),float)
    sz=sanitize_value(get_row_val(row,'z') or get_row_val(row,'Z'),float)
    prepared={'observed':(sx,sy,sz),'distance':dist_est,
              'orthogonal_distance':None,'analytic_distance':None}
    if not all(v is not None for v in (sx,sy,sz)) or (sx==0 and sy==0 and sz==0):
        return prepared
    if not parent_coords or not all(c is not None for c in parent_coords):
        return prepared
    ef,nf,cf,et,nt,ct=parent_coords
    dx,dy,dz=et-ef,nt-nf,ct-cf
    l_scan=math.sqrt(dx*dx+dy*dy+dz*dz)
    if not (l_scan>0):return prepared
    wx,wy,wz=sx-ef,sy-nf,sz-cf
    t=(wx*dx+wy*dy+wz*dz)/(l_scan*l_scan)
    proj_x,proj_y,proj_z=ef+t*dx,nf+t*dy,cf+t*dz
    prepared['orthogonal_distance']=math.sqrt((sx-proj_x)**2+(sy-proj_y)**2+(sz-proj_z)**2)
    prepared['scan_length']=l_scan
    if dist_est is not None and dist_est>0:
        calc_x=ef+(dist_est/l_scan)*dx
        calc_y=nf+(dist_est/l_scan)*dy
        calc_z=cf+(dist_est/l_scan)*dz
        prepared['calculated']=(calc_x,calc_y,calc_z)
        prepared['analytic_distance']=math.sqrt((sx-calc_x)**2+(sy-calc_y)**2+(sz-calc_z)**2)
    return prepared


def outside_line(rule, context):
    value=context.row['orthogonal_distance']
    return value is not None and value>rule.parameters['tolerance']


def different_from_point(rule, context):
    value=context.row['analytic_distance']
    return value is not None and value>rule.parameters['tolerance']


def validate_structure_geometry(row, dist_est, parent_coords, register):
    from ..definitions.structure_geometry import STRUCTURE_GEOMETRY_RULES
    from ..engine import evaluate
    context=EvaluationContext(prepare_geometry(row,dist_est,parent_coords),{},
                              parent_coords=tuple(parent_coords) if parent_coords else None)
    for rule in STRUCTURE_GEOMETRY_RULES:
        if not rule.enabled or not evaluate(rule,context):continue
        sx,sy,sz=context.row['observed']
        if rule.kind=='structure_geometry_line':
            details={'x':round(sx,2),'y':round(sy,2),'z':round(sz,2),
                     'desv':round(context.row['orthogonal_distance'],2)}
        else:
            ef,nf,cf,et,nt,ct=context.parent_coords
            calc_x,calc_y,calc_z=context.row['calculated']
            details={'diff':round(context.row['analytic_distance'],2),
                     'decl_x':round(sx,2),'decl_y':round(sy,2),'decl_z':round(sz,2),
                     'calc_x':round(calc_x,2),'calc_y':round(calc_y,2),'calc_z':round(calc_z,2),
                     'ef':round(ef,2),'nf':round(nf,2),'cf':round(cf,2),
                     'et':round(et,2),'nt':round(nt,2),'ct':round(ct,2),
                     'dest':round(dist_est,2),'l_scan':round(context.row['scan_length'],2)}
        register(rule.field,sx,rule.code,**details)
