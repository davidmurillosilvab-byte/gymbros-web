# Crea el atajo "Gymbros Pasos": lee pasos y distancia de hoy en Salud y los deja en la cuenta anónima del código.
import plistlib, sys, uuid

KEY = 'AIzaSyCXOsBK3_Rstcj7Pdk_QgV4xyJOYNdYtcg'  # identificador público del proyecto, no es una contraseña
acts = []

def add(name, params):
    u = str(uuid.uuid4()).upper()
    acts.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.' + name, 'WFWorkflowActionParameters': {'UUID': u, **params}})
    return u

def out(u, name): return {'Type': 'ActionOutput', 'OutputUUID': u, 'OutputName': name}
def ref(u, name): return {'Value': out(u, name), 'WFSerializationType': 'WFTextTokenAttachment'}
def text(*parts):
    s, at = '', {}
    for p in parts:
        if isinstance(p, dict): at['{%d, 1}' % len(s)] = p; s += '\ufffc'
        else: s += p
    return {'Value': {'string': s, 'attachmentsByRange': at}, 'WFSerializationType': 'WFTextTokenString'}
def body(**kv):
    return {'Value': {'WFDictionaryFieldValueItems': [{'WFItemType': 0, 'WFKey': text(k), 'WFValue': v} for k, v in kv.items()]}, 'WFSerializationType': 'WFDictionaryFieldValue'}
def post(url, **kv):
    return add('downloadurl', {'WFURL': url, 'WFHTTPMethod': 'POST', 'WFHTTPBodyType': 'JSON', 'ShowHeaders': False, 'WFJSONValues': body(**kv)})
def total(kind, unit):
    rows = [{'Property': 'Type', 'Operator': 4, 'Removable': False, 'Bounded': True, 'Values': {'Enumeration': {'Value': kind, 'WFSerializationType': 'WFStringSubstitutableState'}}},
            {'Property': 'Start Date', 'Operator': 1002, 'Removable': False, 'Bounded': True, 'Values': {'Number': '7', 'Unit': 16}}]
    h = add('filter.health.quantity', {'WFHKSampleFilteringUnit': unit, 'WFHKSampleFilteringGroupBy': 'Day',
        'WFContentItemFilter': {'Value': {'WFActionParameterFilterPrefix': 1, 'WFContentPredicateBoundedDate': False, 'WFActionParameterFilterTemplates': rows}, 'WFSerializationType': 'WFContentPredicateTableTemplate'}})
    s = add('statistics', {'WFStatisticsOperation': 'Sum', 'Input': ref(h, 'Health Samples')})
    return add('round', {'WFInput': ref(s, 'Statistics'), 'WFRoundTo': 'Ones Place'})

code = add('gettext', {'WFTextActionText': ''})
steps, dist = total('Steps', 'count'), total('Walking + Running Distance', 'm')
now = add('date', {'WFDateActionMode': 'Current Date'})
day = add('format.date', {'WFDate': text(out(now, 'Date')), 'WFDateFormatStyle': 'Custom', 'WFDateFormat': 'yyyy-MM-dd'})
tok = post('https://securetoken.googleapis.com/v1/token?key=' + KEY, grant_type=text('refresh_token'), refresh_token=text(out(code, 'Text')))
idt = add('getvalueforkey', {'WFDictionaryKey': 'id_token', 'WFInput': ref(tok, 'Contents of URL')})
post('https://identitytoolkit.googleapis.com/v1/accounts:update?key=' + KEY, idToken=text(out(idt, 'Dictionary Value')),
     displayName=text(out(day, 'Formatted Date'), '|', out(steps, 'Rounded Number'), '|', out(dist, 'Rounded Number')))

wf = {'WFWorkflowMinimumClientVersion': 900, 'WFWorkflowMinimumClientVersionString': '900', 'WFWorkflowClientVersion': '2607.0.2',
      'WFWorkflowIcon': {'WFWorkflowIconStartColor': 4251333119, 'WFWorkflowIconGlyphNumber': 59769}, 'WFWorkflowTypes': [], 'WFWorkflowInputContentItemClasses': [],
      'WFWorkflowOutputContentItemClasses': [], 'WFWorkflowHasShortcutInputVariables': False, 'WFWorkflowActions': acts,
      'WFWorkflowImportQuestions': [{'ActionIndex': 0, 'Category': 'Parameter', 'ParameterKey': 'WFTextActionText', 'DefaultValue': '', 'Text': 'Pega el código que copiaste en Gymbros'}]}
with open(sys.argv[1], 'wb') as f: plistlib.dump(wf, f, fmt=plistlib.FMT_BINARY)
print(len(acts), 'acciones')
