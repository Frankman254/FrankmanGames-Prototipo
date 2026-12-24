// Luces a la vez que admite cualquier material de la escena: ambiente, sol, seis farolas o antorchas,
// la del personaje, la del hada y las de prueba de enemigos. `Atmosphere` se lo pone a los materiales
// nuevos, pero lo hace un instante después de crearlos: quien congele un material al crearlo tiene que
// ponérselo antes, o su shader se compila con las 4 luces por defecto de Babylon y el resto no le llega.
export const MAX_SCENE_LIGHTS = 13;
